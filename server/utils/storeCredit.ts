import type { Order, Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { STORE_CREDIT_LOG_LIMIT } from '~/utils/storeCredit'
import type { StoreCreditReason, StoreCreditSummary } from '~/types/storeCredit'

// 購物金只在訂單流程的交易裡增減（下單折抵、取消／退款退回、確認入帳送加購回饋、退款收回），沒有會員或站長直接改餘額的 API
// 每種異動以「訂單＋原因」唯一鍵記錄，同一筆訂單重複觸發也只算一次

async function addCredit(tx: Prisma.TransactionClient, userId: string, delta: number, reason: StoreCreditReason, orderId: number) {
    await tx.storeCreditLog.create({ data: { userId, delta, reason, orderId } })
    await tx.storeCredit.upsert({ where: { userId }, update: { balance: { increment: delta } }, create: { userId, balance: delta } })
}

async function findLog(tx: Prisma.TransactionClient, orderId: number, reason: StoreCreditReason) {
    return await tx.storeCreditLog.findUnique({ where: { orderId_reason: { orderId, reason } }, select: { userId: true, delta: true } })
}

// 會員摘要（頭像選單）一起批次送出的餘額查詢
export function myStoreCreditQuery(userId: string) {
    return prisma.storeCredit.findUnique({ where: { userId }, select: { balance: true } })
}

// 結帳時可用的餘額（負數當 0）；下單時在交易裡重讀
export async function getStoreCreditBalance(userId: string, client: Prisma.TransactionClient | typeof prisma = prisma): Promise<number> {
    const row = await client.storeCredit.findUnique({ where: { userId }, select: { balance: true } })
    return Math.max(0, row?.balance ?? 0)
}

// 下單折抵：條件式扣款，餘額不足（例如另一個分頁剛用掉）時整筆失敗；呼叫端已鎖住這位買家的下單
export async function spendOrderCredit(tx: Prisma.TransactionClient, userId: string, orderId: number, amount: number) {
    if (amount <= 0) return
    const { count } = await tx.storeCredit.updateMany({ where: { userId, balance: { gte: amount } }, data: { balance: { decrement: amount } } })
    if (!count) throw createError({ statusCode: 409, message: '購物金餘額有變動，請回結帳頁重新確認金額' })
    await tx.storeCreditLog.create({ data: { userId, delta: -amount, reason: 'order-use', orderId } })
}

// 訂單取消（確認入帳前）或退款：退回這筆折抵的購物金
export async function releaseOrderCredit(tx: Prisma.TransactionClient, orderId: number) {
    const used = await findLog(tx, orderId, 'order-use')
    if (!used || await findLog(tx, orderId, 'order-release')) return
    await addCredit(tx, used.userId, -used.delta, 'order-release', orderId)
}

// 確認入帳：金錢加購的金額全數轉成購物金
export async function awardOrderPokeBuyCredit(tx: Prisma.TransactionClient, order: Pick<Order, 'id' | 'userId' | 'pokeBuyAmount'>) {
    if (order.pokeBuyAmount <= 0 || await findLog(tx, order.id, 'poke-buy')) return
    await addCredit(tx, order.userId, order.pokeBuyAmount, 'poke-buy', order.id)
}

// 退款：加購的錢退給買家，同時收回送的購物金；已經用掉的讓餘額變成負數，之後入帳的先抵扣
export async function revokeOrderPokeBuyCredit(tx: Prisma.TransactionClient, orderId: number) {
    const awarded = await findLog(tx, orderId, 'poke-buy')
    if (!awarded || await findLog(tx, orderId, 'refund')) return
    await addCredit(tx, awarded.userId, -awarded.delta, 'refund', orderId)
}

// 我的購物金：只看自己的（userId 取自 token）
export async function getStoreCreditSummary(userId: string): Promise<StoreCreditSummary> {
    const [credit, logs] = await prisma.$transaction([
        prisma.storeCredit.findUnique({ where: { userId }, select: { balance: true } }),
        prisma.storeCreditLog.findMany({ where: { userId }, orderBy: { id: 'desc' }, take: STORE_CREDIT_LOG_LIMIT, select: { id: true, delta: true, reason: true, orderId: true, createdAt: true } }),
    ])
    const orderIds = [...new Set(logs.map(log => log.orderId).filter((id): id is number => id !== null))]
    const orders = orderIds.length ? await prisma.order.findMany({ where: { id: { in: orderIds }, userId }, select: { id: true, orderNo: true } }) : []
    const orderNos = new Map(orders.map(order => [order.id, order.orderNo]))
    return {
        balance: credit?.balance ?? 0,
        logs: logs.map(log => ({
            id: log.id,
            delta: log.delta,
            reason: log.reason as StoreCreditReason,
            orderNo: log.orderId ? orderNos.get(log.orderId) ?? null : null,
            createdAt: log.createdAt.toISOString(),
        })),
    }
}
