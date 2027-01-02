import type { Order, Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { findKit } from '@/server/kits'
import { COIN_LOG_LIMIT, COIN_MAX_USE_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DEFAULT } from '~/utils/coin'
import type { CoinReason, CoinSummary } from '~/types/coin'

// 模幣的增減一律在交易裡經過這裡：訂單流程（下單折抵、取消／退款退回、完成回饋）、優惠券贈送、兌換數位套件、站長手動調整
// 訂單相關的異動以「訂單＋原因」唯一鍵記錄，同一筆訂單重複觸發也只算一次；扣款一律用條件式更新，餘額不會變成負數
// 沒有會員直接改餘額的 API；規則見 docs/coin.md

type CoinDbClient = Prisma.TransactionClient | typeof prisma
type CoinSource = { orderId?: number, couponId?: number, kitSlug?: string, note?: string }

// 加模幣（退回、回饋、贈送）
export async function addCoins(tx: Prisma.TransactionClient, userId: string, delta: number, reason: CoinReason, source: CoinSource = {}) {
    if (delta <= 0) return
    await tx.coinLog.create({ data: { userId, delta, reason, ...source } })
    await tx.coinBalance.upsert({ where: { userId }, update: { balance: { increment: delta } }, create: { userId, balance: delta } })
}

// 扣模幣：條件式扣款，餘額不足（例如另一個分頁剛用掉）時回傳 false，由呼叫端決定要回什麼錯誤
export async function trySpendCoins(tx: Prisma.TransactionClient, userId: string, amount: number, reason: CoinReason, source: CoinSource = {}): Promise<boolean> {
    if (amount <= 0) return true
    const { count } = await tx.coinBalance.updateMany({ where: { userId, balance: { gte: amount } }, data: { balance: { decrement: amount } } })
    if (!count) return false
    await tx.coinLog.create({ data: { userId, delta: -amount, reason, ...source } })
    return true
}

async function findOrderLog(tx: Prisma.TransactionClient, orderId: number, reason: CoinReason) {
    return await tx.coinLog.findUnique({ where: { orderId_reason: { orderId, reason } }, select: { userId: true, delta: true } })
}

// 全站回饋比例與折抵上限：下單、結帳資料都以資料庫最新設定為準（不走公開快取）；rewardPercent 是實際套用的比例，全站回饋關閉時為 0
export async function loadCoinSettings(client: CoinDbClient = prisma): Promise<{ rewardPercent: number, maxUsePercent: number }> {
    const row = await client.siteSetting.findUnique({ where: { id: 1 }, select: { coinRewardEnabled: true, coinRewardPercent: true, coinMaxUsePercent: true } })
    return {
        rewardPercent: getEffectiveCoinRewardPercent({ coinRewardEnabled: row?.coinRewardEnabled ?? true, coinRewardPercent: row?.coinRewardPercent ?? COIN_REWARD_PERCENT_DEFAULT }),
        maxUsePercent: row?.coinMaxUsePercent ?? COIN_MAX_USE_PERCENT_DEFAULT,
    }
}

// 會員摘要（頭像選單）一起批次送出的餘額查詢
export function myCoinBalanceQuery(userId: string) {
    return prisma.coinBalance.findUnique({ where: { userId }, select: { balance: true } })
}

export async function getCoinBalance(userId: string, client: CoinDbClient = prisma): Promise<number> {
    const row = await client.coinBalance.findUnique({ where: { userId }, select: { balance: true } })
    return Math.max(0, row?.balance ?? 0)
}

// 下單折抵：呼叫端已鎖住這位買家的下單；餘額不足整筆失敗
export async function spendOrderCoins(tx: Prisma.TransactionClient, userId: string, orderId: number, amount: number) {
    if (!await trySpendCoins(tx, userId, amount, 'order-use', { orderId })) {
        throw createError({ statusCode: 409, message: '模幣餘額有變動，請回結帳頁重新確認金額' })
    }
}

// 訂單取消（確認入帳前）或退款：退回這筆折抵的模幣
export async function releaseOrderCoins(tx: Prisma.TransactionClient, orderId: number) {
    const used = await findOrderLog(tx, orderId, 'order-use')
    if (!used || await findOrderLog(tx, orderId, 'order-release')) return
    await addCoins(tx, used.userId, -used.delta, 'order-release', { orderId })
}

// 訂單完成：入帳下單時算好的商品回饋與優惠券加碼（完成後不能退款，不用收回）；回傳這次入帳的枚數
export async function awardOrderCoins(tx: Prisma.TransactionClient, order: Pick<Order, 'id' | 'userId' | 'coinReward' | 'couponCoinReward' | 'couponId'>): Promise<number> {
    let awarded = 0
    if (order.coinReward > 0 && !await findOrderLog(tx, order.id, 'order-reward')) {
        await addCoins(tx, order.userId, order.coinReward, 'order-reward', { orderId: order.id })
        awarded += order.coinReward
    }
    if (order.couponCoinReward > 0 && !await findOrderLog(tx, order.id, 'coupon-reward')) {
        await addCoins(tx, order.userId, order.couponCoinReward, 'coupon-reward', { orderId: order.id, couponId: order.couponId ?? undefined })
        awarded += order.couponCoinReward
    }
    return awarded
}

// 站長手動調整（呼叫端先 requireOwner）：扣除時不能扣到負數
export async function adjustCoins(userId: string, delta: number, note: string) {
    await prisma.$transaction(async (tx) => {
        if (delta > 0) return await addCoins(tx, userId, delta, 'admin', { note })
        if (!await trySpendCoins(tx, userId, -delta, 'admin', { note })) throw createError({ statusCode: 409, message: '會員的模幣餘額不足，不能扣這麼多' })
    })
}

// 模幣餘額與最近異動：會員看自己的（userId 取自 token）、站長在會員詳細資料看；訂單編號只帶這位會員自己的訂單
export async function getCoinSummary(userId: string): Promise<CoinSummary> {
    const [balance, logs] = await prisma.$transaction([
        prisma.coinBalance.findUnique({ where: { userId }, select: { balance: true } }),
        prisma.coinLog.findMany({ where: { userId }, orderBy: { id: 'desc' }, take: COIN_LOG_LIMIT }),
    ])
    const orderIds = [...new Set(logs.map(log => log.orderId).filter((id): id is number => id !== null))]
    const couponIds = [...new Set(logs.map(log => log.couponId).filter((id): id is number => id !== null))]
    const [orders, coupons] = await prisma.$transaction([
        prisma.order.findMany({ where: { id: { in: orderIds }, userId }, select: { id: true, orderNo: true } }),
        prisma.coupon.findMany({ where: { id: { in: couponIds } }, select: { id: true, title: true } }),
    ])
    const orderNos = new Map(orders.map(order => [order.id, order.orderNo]))
    const couponTitles = new Map(coupons.map(coupon => [coupon.id, coupon.title]))
    return {
        balance: balance?.balance ?? 0,
        logs: logs.map(log => ({
            id: log.id,
            delta: log.delta,
            reason: log.reason as CoinReason,
            orderNo: log.orderId ? orderNos.get(log.orderId) ?? null : null,
            detail: log.note || (log.kitSlug ? findKit(log.kitSlug)?.title ?? '' : '') || (log.couponId ? couponTitles.get(log.couponId) ?? '' : ''),
            createdAt: log.createdAt.toISOString(),
        })),
    }
}
