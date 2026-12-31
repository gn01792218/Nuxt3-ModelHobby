import { randomBytes } from 'node:crypto'
import type { H3Event } from 'h3'
import type { DigitalKitGift } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { sendUserMails } from '@/server/utils/orderMail'
import { getMailBrand } from '@/server/utils/siteSetting'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { requireUser } from '@/server/utils/order'
import { findKit, listKits } from '@/server/kits'
import type { AdminDigitalKit, DigitalKit, KitGrantResult, KitProgress, MyKitGift } from '~/types/digitalKit'
import { KIT_GRANT_MAX, parseKitProgress, toKitSummary } from '~/utils/digitalKit'
import { buildKitGiftMail } from '~/utils/digitalKitMail'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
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
        select: { id: true, kitSlug: true, userId: true, email: true, message: true, createdAt: true, openedAt: true, completedAt: true, shareToken: true, campaignId: true, orderId: true },
    })
    const userIds = [...new Set(gifts.map(gift => gift.userId))]
    const orderIds = [...new Set(gifts.flatMap(gift => gift.orderId ? [gift.orderId] : []))]
    const [profiles, orders] = await prisma.$transaction([
        prisma.profile.findMany({ where: { userId: { in: userIds } }, select: { userId: true, name: true } }),
        prisma.order.findMany({ where: { id: { in: orderIds } }, select: { id: true, orderNo: true } }),
    ])
    const orderNos = new Map(orders.map(order => [order.id, order.orderNo]))
    const nicknames = new Map(profiles.map(profile => [profile.userId, profile.name]))
    //已從 server/kits 移除的套件：收禮者看不到，但資料還在，列出來讓站長能收回
    const kits = listKits()
    const retiredSlugs = [...new Set(gifts.map(gift => gift.kitSlug))].filter(slug => !kits.some(kit => kit.slug === slug))
    const summaries = [
        ...kits.map(kit => ({ ...toKitSummary(kit), retired: false })),
        ...retiredSlugs.map(slug => ({ slug, title: `已下架的套件（${slug}）`, summary: '這盒套件已從程式移除，收禮者看不到；可以收回刪除這些禮物的資料。', partCount: 0, retired: true })),
    ]
    return summaries.map(kit => ({
        ...kit,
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
        })),
    }))
}

// 站長：送一盒套件給勾選的會員；只送給 Email 已驗證的帳號，已經送過的略過，新收到的寄信通知（寄信失敗不影響送禮）
export async function grantKit(kit: DigitalKit, rawUserIds: unknown, message: string): Promise<KitGrantResult> {
    if (!Array.isArray(rawUserIds) || !rawUserIds.length) throw createError({ statusCode: 400, message: '請選擇要送禮的會員' })
    const userIds = rawUserIds.filter(isUuid)
    if (userIds.length !== rawUserIds.length) throw createError({ statusCode: 400, message: '會員資料不正確，請重新整理後再試' })
    if (userIds.length > KIT_GRANT_MAX) throw createError({ statusCode: 400, message: `一次最多送給 ${KIT_GRANT_MAX} 位會員` })

    const users = (await findGrantableAuthUsers([...new Set(userIds)], [])).filter((user): user is { id: string, email: string } => !!user.email)
    const unavailableUsers = new Set(userIds).size - users.length
    //一次批次建立，已經有的（含同時送出兩次）靠唯一鍵略過；只寄信給這次真的建立的
    const rows = users.length
        ? await prisma.digitalKitGift.createManyAndReturn({
            data: users.map(user => ({ kitSlug: kit.slug, userId: user.id, email: user.email, message })),
            skipDuplicates: true,
            select: { userId: true },
        })
        : []
    const createdIds = new Set(rows.map(row => row.userId))
    const created = users.filter(user => createdIds.has(user.id))

    const { public: { siteUrl } } = useRuntimeConfig()
    const mail = buildKitGiftMail(kit.title, message, { giftsUrl: `${siteUrl}/User/Gifts`, brand: await getMailBrand() })
    await sendUserMails(created.map(user => user.email), mail)
    return { granted: created.length, skipped: users.length - created.length, unavailableUsers }
}

// campaignTitle：活動送出的禮物帶買家看到的活動名稱（活動已刪除或站長手動送的是 null）
export function toMyKitGift(gift: DigitalKitGift, kit: DigitalKit, campaignTitle: string | null = null): MyKitGift {
    return {
        id: gift.id,
        kit: toKitSummary(kit),
        message: gift.message,
        campaignTitle,
        createdAt: gift.createdAt.toISOString(),
        openedAt: gift.openedAt?.toISOString() ?? null,
        completedAt: gift.completedAt?.toISOString() ?? null,
    }
}

// 禮物來源活動的買家看到的名稱（只回 title，不回站長用的名稱）
export async function findCampaignTitles(campaignIds: (number | null)[]): Promise<Map<number, string>> {
    const ids = [...new Set(campaignIds.filter((id): id is number => id !== null))]
    if (!ids.length) return new Map()
    const rows = await prisma.digitalKitCampaign.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } })
    return new Map(rows.map(row => [row.id, row.title]))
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
