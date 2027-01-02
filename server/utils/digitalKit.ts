import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import type { DigitalKitGift, Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { sendUserMails } from '@/server/utils/orderMail'
import { getMailBrand } from '@/server/utils/siteSetting'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { requireUser } from '@/server/utils/order'
import { findKit, listKits } from '@/server/kits'
import type { AdminDigitalKit, DigitalKit, KitGrantResult, KitProgress, MyKitGift } from '~/types/digitalKit'
import { KIT_GRANT_MAX, getKitBoxArtMailUrl, getKitStockRemaining, parseKitProgress, toKitSummary } from '~/utils/digitalKit'
import { buildKitGiftMail } from '~/utils/digitalKitMail'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { HOLDING_ORDER_STATUSES } from '~/utils/order'
import { isUuid } from '~/utils/uuid'

// 數位組裝套件禮物的讀寫：送禮、收回、列表限 owner（呼叫端第一行先 requireOwner）；禮物與進度只有收禮者本人能讀寫
// 收禮者 Email 只回給站長；公開展示頁只回套件、進度與收禮者自己設的暱稱

const NOT_FOUND = '找不到這份禮物，可能已被收回'

// 站長：依路由參數 slug 取套件
export function requireKit(event: H3Event): DigitalKit {
    const kit = findKit(getRouterParam(event, 'slug'))
    if (!kit) throw createError({ statusCode: 404, message: '找不到這盒套件' })
    return kit
}

// 站長：每盒套件送給了誰、拆封與完成狀態
export async function listAdminKits(): Promise<AdminDigitalKit[]> {
    const gifts = await prisma.digitalKitGift.findMany({
        orderBy: { createdAt: 'desc' },
        select: { id: true, kitSlug: true, userId: true, email: true, message: true, createdAt: true, openedAt: true, completedAt: true, shareToken: true, campaignId: true, orderId: true, festivalGiftId: true, coinSpent: true },
    })
    const userIds = [...new Set(gifts.map(gift => gift.userId))]
    const orderIds = [...new Set(gifts.flatMap(gift => gift.orderId ? [gift.orderId] : []))]
    const festivalIds = [...new Set(gifts.flatMap(gift => gift.festivalGiftId ? [gift.festivalGiftId] : []))]
    const [profiles, orders, settings, festivals, reserved] = await prisma.$transaction([
        prisma.profile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, name: true } }),
        prisma.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, orderNo: true } }),
        prisma.digitalKitSetting.findMany({ select: { kitSlug: true, stockLimit: true, price: true, onSale: true, saleNote: true, coinPrice: true } }),
        prisma.festivalGift.findMany({ where: { id: { in: festivalIds } }, select: { id: true, name: true } }),
        kitReservedQuery(),
    ])
    const reservedBySlug = toReservedMap(reserved)
    const festivalNames = new Map(festivals.map(festival => [festival.id, festival.name]))
    const settingBySlug = new Map(settings.map(setting => [setting.kitSlug, setting]))
    const orderNos = new Map(orders.map(order => [order.id, order.orderNo]))
    const nicknames = new Map(profiles.map(profile => [profile.userId, profile.name]))
    //已從 server/kits 移除的套件：收禮者看不到，但資料還在，列出來讓站長能收回
    const kits = listKits()
    const retiredSlugs = [...new Set(gifts.map(gift => gift.kitSlug))].filter(slug => !kits.some(kit => kit.slug === slug))
    const summaries = [
        ...kits.map(kit => ({ ...toKitSummary(kit), retired: false })),
        ...retiredSlugs.map(slug => ({ slug, title: `已下架的套件（${slug}）`, summary: '這盒套件已從程式移除，收禮者看不到；可以收回刪除這些禮物的資料。', difficulty: 0, partCount: 0, retired: true })),
    ]
    return summaries.map(kit => ({
        ...kit,
        stockLimit: settingBySlug.get(kit.slug)?.stockLimit ?? null,
        reserved: reservedBySlug.get(kit.slug) ?? 0,
        price: settingBySlug.get(kit.slug)?.price ?? null,
        onSale: settingBySlug.get(kit.slug)?.onSale ?? false,
        saleNote: settingBySlug.get(kit.slug)?.saleNote ?? '',
        coinPrice: settingBySlug.get(kit.slug)?.coinPrice ?? null,
        gifts: gifts.filter(gift => gift.kitSlug === kit.slug).map(gift => ({
            id: gift.id,
            userId: gift.userId,
            email: gift.email,
            nickname: nicknames.get(gift.userId) ?? '',
            message: gift.message,
            createdAt: gift.createdAt.toISOString(),
            openedAt: gift.openedAt?.toISOString() ?? null,
            completedAt: gift.completedAt?.toISOString() ?? null,
            shared: !!gift.shareToken,
            campaignId: gift.campaignId,
            orderNo: gift.orderId ? orderNos.get(gift.orderId) ?? null : null,
            festivalName: gift.festivalGiftId ? festivalNames.get(gift.festivalGiftId) ?? '已刪除的節慶禮' : null,
            coinSpent: gift.coinSpent,
        })),
    }))
}

// 會員還沒拆封的禮物數（頭像選單的紅點用），套件已下架的不算；回傳查詢本身，讓呼叫端可以跟其他讀取併進同一個 $transaction
export function unopenedGiftCountQuery(userId: string) {
    return prisma.digitalKitGift.count({ where: { userId, openedAt: null, kitSlug: { in: listKits().map(kit => kit.slug) } } })
}

// 尚未確認付款（待付款、待確認入帳）的數位套件訂單佔住的份數：算進限量，取消或逾期時自動還回（訂單狀態改變就不再計入）
// 不給 slugs 時查全部套件
export function kitReservedQuery(slugs?: string[], client: Prisma.TransactionClient = prisma) {
    return client.orderItem.groupBy({
        by: ['kitSlug'],
        where: { kitSlug: slugs ? { in: slugs } : { not: null }, order: { status: { in: HOLDING_ORDER_STATUSES } } },
        _sum: { quantity: true },
        orderBy: { kitSlug: 'asc' },
    })
}
function toReservedMap(rows: { kitSlug: string | null, _sum?: unknown }[]): Map<string, number> {
    return new Map(rows.flatMap(row => row.kitSlug ? [[row.kitSlug, (row._sum as { quantity: number | null } | undefined)?.quantity ?? 0] as const] : []))
}

// 套件限量的查詢：分成三段，讓呼叫端跟其他讀取放進同一個 $transaction 批次送出（展開在陣列裡），再用 toKitStock 算出每盒剩下幾盒
export function kitStockQueries(slugs: string[]) {
    return [
        prisma.digitalKitSetting.findMany({ where: { kitSlug: { in: slugs } }, select: { kitSlug: true, stockLimit: true } }),
        prisma.digitalKitGift.groupBy({ by: ['kitSlug'], where: { kitSlug: { in: slugs } }, _count: { _all: true }, orderBy: { kitSlug: 'asc' } }),
        kitReservedQuery(slugs),
    ] as const
}
export interface KitStock { remaining: number | null, limited: boolean } // remaining：null 不限量
export function toKitStock(
    slugs: string[],
    settings: { kitSlug: string, stockLimit: number | null }[],
    counts: { kitSlug: string, _count: unknown }[],
    reserved: { kitSlug: string | null, _sum?: unknown }[],
): Map<string, KitStock> {
    const limits = new Map(settings.map(setting => [setting.kitSlug, setting.stockLimit]))
    const given = new Map(counts.map(row => [row.kitSlug, (row._count as { _all: number })._all]))
    const held = toReservedMap(reserved)
    return new Map(slugs.map((slug) => {
        const limit = limits.get(slug) ?? null
        return [slug, { remaining: getKitStockRemaining(limit, (given.get(slug) ?? 0) + (held.get(slug) ?? 0)), limited: limit !== null }]
    }))
}

// 送出套件一律包在這裡：同一盒的送禮依序進行（交易內的 advisory lock），讀剩下的盒數到寫入之間不會被同時送出的請求插隊，限量不會超送
// task 拿到交易用的 client 與剩下的盒數（null 不限量；收回的禮物已刪除，會還回名額），在同一個交易裡寫入
// 同一盒的送禮會排隊等鎖（例如站長連續確認多筆買就送訂單），交易模式連線每次查詢都要多趟往返；放寬 Prisma 預設的 2 秒等待／5 秒逾時，避免排隊的送禮逾時失敗
export const KIT_STOCK_LOCK_TRANSACTION = { maxWait: 15_000, timeout: 30_000 }

export async function withKitStockLock<T>(slug: string, task: (tx: Prisma.TransactionClient, stock: { stockLimit: number | null, remaining: number | null }) => Promise<T>): Promise<T> {
    return await prisma.$transaction(async tx => await task(tx, await lockKitStock(tx, slug)), KIT_STOCK_LOCK_TRANSACTION)
}

// 剩下的盒數已扣掉尚未確認付款的數位套件訂單佔住的份數（kitReservedQuery）；販售下單也鎖同一把鎖
// 在呼叫端自己的交易裡鎖住一盒套件的送禮並讀剩下的盒數（一次要送好幾盒時用，例如節慶禮全部一起領）；同一個交易要鎖多盒時依 slug 排序再鎖，避免互相等待
// 交易要用 KIT_STOCK_LOCK_TRANSACTION 的等待與逾時設定
export async function lockKitStock(tx: Prisma.TransactionClient, slug: string): Promise<{ stockLimit: number | null, remaining: number | null }> {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`digital-kit-stock:${slug}`}))`
    const setting = await tx.digitalKitSetting.findUnique({ where: { kitSlug: slug }, select: { stockLimit: true } })
    const stockLimit = setting?.stockLimit ?? null
    if (stockLimit === null) return { stockLimit, remaining: null }
    const given = await tx.digitalKitGift.count({ where: { kitSlug: slug } })
    const [held] = await kitReservedQuery([slug], tx)
    return { stockLimit, remaining: getKitStockRemaining(stockLimit, given + ((held?._sum as { quantity: number | null } | undefined)?.quantity ?? 0)) }
}

// 站長：送一盒套件給勾選的會員（每人一盒，已經有這盒的照樣再送一份）；只送給 Email 已驗證的帳號並寄信通知（寄信失敗不影響送禮）
// 有限量時剩下的盒數不夠送給所有人就整批不送，請站長減少人數
export async function grantKit(kit: DigitalKit, rawUserIds: unknown, message: string): Promise<KitGrantResult> {
    if (!Array.isArray(rawUserIds) || !rawUserIds.length) throw createError({ statusCode: 400, message: '請選擇要送禮的會員' })
    const userIds = rawUserIds.filter(isUuid)
    if (userIds.length !== rawUserIds.length) throw createError({ statusCode: 400, message: '會員資料不正確，請重新整理後再試' })
    if (userIds.length > KIT_GRANT_MAX) throw createError({ statusCode: 400, message: `一次最多送給 ${KIT_GRANT_MAX} 位會員` })

    const users = (await findGrantableAuthUsers([...new Set(userIds)], [])).filter((user): user is { id: string, email: string } => !!user.email)
    const unavailableUsers = new Set(userIds).size - users.length
    if (users.length) {
        await withKitStockLock(kit.slug, async (tx, { stockLimit, remaining }) => {
            if (remaining !== null && users.length > remaining) {
                throw createError({ statusCode: 409, message: remaining ? `這盒限量 ${stockLimit} 盒，只剩 ${remaining} 盒，請減少送禮人數` : `這盒限量 ${stockLimit} 盒，已經送完了` })
            }
            await tx.digitalKitGift.createMany({ data: users.map(user => ({ kitSlug: kit.slug, userId: user.id, email: user.email, message })) })
        })
        const { public: { siteUrl } } = useRuntimeConfig()
        const mail = buildKitGiftMail(kit.title, message, { giftsUrl: `${siteUrl}/User/Gifts`, brand: await getMailBrand(), boxArtUrl: `${siteUrl}${getKitBoxArtMailUrl(kit.slug)}` })
        await sendUserMails(users.map(user => user.email), mail)
    }
    return { granted: users.length, unavailableUsers }
}

// campaignTitle：活動送出的禮物帶買家看到的活動名稱（活動已刪除或站長手動送的是 null）；copy 是同一盒的第幾份與總份數（numberKitGiftCopies）
export function toMyKitGift(gift: DigitalKitGift, kit: DigitalKit, campaignTitle: string | null, copy: { copyNo: number, copies: number }): MyKitGift {
    return {
        id: gift.id,
        kit: toKitSummary(kit),
        title: gift.title,
        copyNo: copy.copyNo,
        copies: copy.copies,
        message: gift.message,
        campaignTitle,
        createdAt: gift.createdAt.toISOString(),
        openedAt: gift.openedAt?.toISOString() ?? null,
        completedAt: gift.completedAt?.toISOString() ?? null,
    }
}

// 禮物來源活動（買就送或節慶禮）的會員看到的名稱（只回 title，不回站長用的名稱）；回傳查詢函式，活動已刪除或站長手動送的是 null
type GiftSource = Pick<DigitalKitGift, 'campaignId' | 'festivalGiftId'>
export async function findGiftSourceTitles(gifts: GiftSource[]): Promise<(gift: GiftSource) => string | null> {
    if (!gifts.some(gift => gift.campaignId !== null || gift.festivalGiftId !== null)) return () => null
    const [campaignQuery, festivalQuery] = giftSourceQueries(gifts)
    const [campaigns, festivals] = await prisma.$transaction([campaignQuery, festivalQuery])
    return toGiftSourceTitles(campaigns, festivals)
}

// 來源名稱的兩段查詢：要跟其他讀取放在同一個 $transaction 批次送出時用，結果交給 toGiftSourceTitles
export function giftSourceQueries(gifts: GiftSource[]) {
    const ids = (key: keyof GiftSource) => [...new Set(gifts.flatMap(gift => gift[key] === null ? [] : [gift[key] as number]))]
    return [
        prisma.digitalKitCampaign.findMany({ where: { id: { in: ids('campaignId') } }, select: { id: true, title: true } }),
        prisma.festivalGift.findMany({ where: { id: { in: ids('festivalGiftId') } }, select: { id: true, title: true } }),
    ] as const
}

export function toGiftSourceTitles(campaigns: { id: number, title: string }[], festivals: { id: number, title: string }[]): (gift: GiftSource) => string | null {
    const campaignTitles = new Map(campaigns.map(row => [row.id, row.title]))
    const festivalTitles = new Map(festivals.map(row => [row.id, row.title]))
    return gift => (gift.campaignId !== null ? campaignTitles.get(gift.campaignId) : undefined)
        ?? (gift.festivalGiftId !== null ? festivalTitles.get(gift.festivalGiftId) : undefined)
        ?? null
}

// 存在資料庫的進度再檢查一次（套件定義改版後，舊進度裡不存在的零件、顏色會被濾掉）
export function readStoredProgress(gift: Pick<DigitalKitGift, 'progress'>, kit: DigitalKit): KitProgress | null {
    if (!gift.progress) return null
    return parseKitProgress(gift.progress, kit).data ?? null
}

// 收禮者：依路由參數 id 取自己的禮物；不是自己的一律回 404，不透露禮物是否存在
// 寫入 API 先自己 requireUser、檢查頻率限制再把 user 傳進來，避免沒算到次數就先查資料庫
export async function requireMyGift(event: H3Event, knownUser?: { id: string }): Promise<{ gift: DigitalKitGift, kit: DigitalKit }> {
    const user = knownUser ?? await requireUser(event)
    const id = parsePositiveInt(getRouterParam(event, 'id'))
    if (!id) throw createError({ statusCode: 404, message: NOT_FOUND })
    const gift = await prisma.digitalKitGift.findFirst({ where: { id, userId: user.id } })
    const kit = gift ? findKit(gift.kitSlug) : null
    if (!gift || !kit) throw createError({ statusCode: 404, message: NOT_FOUND })
    return { gift, kit }
}

// 公開展示頁的網址代碼：無法猜測的亂數
export function createShareToken(): string {
    return randomBytes(18).toString('base64url')
}

export function isShareToken(value: unknown): value is string {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{24}$/.test(value)
}
