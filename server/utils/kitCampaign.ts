import type { H3Event } from 'h3'
import type { DigitalKitCampaign } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData } from '@/server/utils/publicCache'
import { sendUserMails } from '@/server/utils/orderMail'
import { getMailBrand } from '@/server/utils/siteSetting'
import { findGrantableAuthUsers } from '@/server/utils/memberAdmin'
import { findKit } from '@/server/kits'
import { ListingStatus } from '~/types/shop'
import type { AdminKitCampaign, KitCampaignInput, KitPromotion } from '~/types/digitalKit'
import { getKitCampaignGrantCount, isKitCampaignActive, matchKitCampaigns } from '~/utils/kitCampaign'
import { getKitBoxArtMailUrl, getKitStockRemaining } from '~/utils/digitalKit'
import { withKitStockLock } from '@/server/utils/digitalKit'
import { buildKitGiftMail } from '~/utils/digitalKitMail'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 數位套件「買就送」活動的 server 端流程：站長管理（呼叫端第一行要先 requireOwner）、前台公開宣傳、確認入帳時送禮
// 判斷規則在 utils/kitCampaign.ts（前端共用）；說明見 docs/digital-kit.md

const NOT_FOUND = '找不到這個活動，可能已被刪除'

function toAdminKitCampaign(row: DigitalKitCampaign, grantedCount: number, listed: Set<number>): AdminKitCampaign {
    return {
        id: row.id,
        kitSlug: row.kitSlug,
        kitTitle: findKit(row.kitSlug)?.title ?? null,
        name: row.name,
        title: row.title,
        message: row.message,
        isActive: row.isActive,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        listingIds: row.listingIds,
        perOrder: row.perOrder,
        perItem: row.perItem,
        perUserLimit: row.perUserLimit,
        listedCount: row.listingIds.filter(id => listed.has(id)).length,
        grantedCount,
        createdAt: row.createdAt.toISOString(),
    }
}

// 站長：活動清單（含送出幾份、活動商品有幾個還在上架），新的在前
export async function listAdminKitCampaigns(): Promise<AdminKitCampaign[]> {
    const [rows, counts] = await prisma.$transaction([
        prisma.digitalKitCampaign.findMany({ orderBy: { id: 'desc' } }),
        prisma.digitalKitGift.groupBy({ by: ['campaignId'], where: { campaignId: { not: null } }, _count: { _all: true }, orderBy: { campaignId: 'asc' } }),
    ])
    const countById = new Map(counts.map(row => [row.campaignId, (row._count as { _all: number })._all]))
    const ids = [...new Set(rows.flatMap(row => row.listingIds))]
    const listed = new Set(ids.length
        ? (await prisma.listing.findMany({ where: { id: { in: ids }, status: ListingStatus.上架中 }, select: { id: true } })).map(listing => listing.id)
        : [])
    return rows.map(row => toAdminKitCampaign(row, countById.get(row.id) ?? 0, listed))
}

export async function requireKitCampaign(event: H3Event): Promise<DigitalKitCampaign> {
    const id = parsePositiveInt(getRouterParam(event, 'id'))
    const row = id ? await prisma.digitalKitCampaign.findUnique({ where: { id } }) : null
    if (!row) throw createError({ statusCode: 404, message: NOT_FOUND })
    return row
}

// 套件要存在；新加入的活動商品要存在且上架中（原本就在活動裡的不再檢查，商品下架後仍能編輯、停用活動）
export async function requireValidKitCampaign(input: KitCampaignInput, current?: DigitalKitCampaign) {
    if (!findKit(input.kitSlug)) throw createError({ statusCode: 400, message: '找不到這盒套件' })
    const added = input.listingIds.filter(id => !current?.listingIds.includes(id))
    if (!added.length) return
    const found = await prisma.listing.findMany({ where: { id: { in: added }, status: ListingStatus.上架中 }, select: { id: true } })
    const missing = added.filter(id => !found.some(listing => listing.id === id))
    if (missing.length) throw createError({ statusCode: 400, message: `商品 ${missing.map(id => `#${id}`).join('、')} 不存在或沒有上架` })
}

export function toKitCampaignData(input: KitCampaignInput) {
    return { ...input, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) }
}

// 前台公開：進行中的活動，只帶買家看得到的欄位與上架中的活動商品與套件有沒有設限量；不含站長名稱、祝福、送出份數與剩下幾盒
// 套件限量送完的活動不宣傳
// 走公開快取，快取裡保留尚未開始的活動，回應前再依目前時間過濾；活動、商品與訂單的寫入（都在 /api/shop 底下）與數位套件管理會清掉這個快取
export async function getPublicKitPromotions(): Promise<KitPromotion[]> {
    const cached = await getCachedPublicData('kit-promotions', loadPublicKitPromotions)
    const now = new Date()
    return cached.filter(promotion => isKitCampaignActive(promotion, now))
}

async function loadPublicKitPromotions(): Promise<KitPromotion[]> {
    const rows = await prisma.digitalKitCampaign.findMany({ where: { isActive: true, endsAt: { gt: new Date() } }, orderBy: { id: 'asc' } })
    if (!rows.length) return []
    const ids = [...new Set(rows.flatMap(row => row.listingIds))]
    const slugs = [...new Set(rows.map(row => row.kitSlug))]
    const [listings, settings, counts] = await prisma.$transaction([
        prisma.listing.findMany({ where: { id: { in: ids }, status: ListingStatus.上架中 }, select: { id: true } }),
        prisma.digitalKitSetting.findMany({ where: { kitSlug: { in: slugs } }, select: { kitSlug: true, stockLimit: true } }),
        prisma.digitalKitGift.groupBy({ by: ['kitSlug'], where: { kitSlug: { in: slugs } }, _count: { _all: true }, orderBy: { kitSlug: 'asc' } }),
    ])
    const listed = new Set(listings.map(listing => listing.id))
    const limits = new Map(settings.map(setting => [setting.kitSlug, setting.stockLimit]))
    const given = new Map(counts.map(row => [row.kitSlug, (row._count as { _all: number })._all]))
    return rows.flatMap((row) => {
        const kit = findKit(row.kitSlug)
        const listingIds = row.listingIds.filter(id => listed.has(id))
        if (!kit || !listingIds.length || getKitStockRemaining(limits.get(kit.slug) ?? null, given.get(kit.slug) ?? 0) === 0) return []
        return [{
            id: row.id, title: row.title, kitSlug: kit.slug, kitTitle: kit.title, listingIds,
            perOrder: row.perOrder, perItem: row.perItem, perUserLimit: row.perUserLimit, limited: (limits.get(kit.slug) ?? null) !== null,
            startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString(),
        }]
    })
}

// 站長確認入帳後：依訂單送符合活動的套件（盒數依活動設定，受每人上限與套件限量限制，見 getKitCampaignGrantCount），每個活動寄一封通知信
// 同一盒有多個活動符合時各自計算（各有自己的盒數與每人上限），依建立順序送；同一張訂單已經送過這個活動就不再送（重複確認入帳不會多送）；帳號已刪除或 Email 未驗證時不送（跟站長手動送禮相同）
// 不回傳錯誤給呼叫端，送禮失敗不影響訂單操作
export async function grantOrderCampaignKits(order: { id: number, userId: string, createdAt: Date | string, items: { listingId: number | null, quantity: number }[] }) {
    try {
        const listingIds = order.items.flatMap(item => item.listingId ? [item.listingId] : [])
        if (!listingIds.length) return
        const createdAt = new Date(order.createdAt)
        const rows = await prisma.digitalKitCampaign.findMany({
            where: { isActive: true, startsAt: { lte: createdAt }, endsAt: { gt: createdAt }, listingIds: { hasSome: listingIds } },
            orderBy: { id: 'asc' },
        })
        const campaigns = matchKitCampaigns(rows, { createdAt, listingIds }).filter(campaign => findKit(campaign.kitSlug))
        if (!campaigns.length) return
        const [user] = await findGrantableAuthUsers([order.userId], [])
        const email = user?.email
        if (!user || !email) return

        const brand = await getMailBrand()
        const { public: { siteUrl } } = useRuntimeConfig()
        for (const campaign of campaigns) {
            const kit = findKit(campaign.kitSlug)!
            //檢查是否送過、已拿幾盒、剩下的限量與寫入都在同一個鎖裡，同時確認入帳不會重複送或超送
            const count = await withKitStockLock(kit.slug, async (tx, { remaining }) => {
                const sameOrder = await tx.digitalKitGift.count({ where: { campaignId: campaign.id, orderId: order.id } })
                if (sameOrder) return 0
                const received = campaign.perUserLimit === null ? 0 : await tx.digitalKitGift.count({ where: { campaignId: campaign.id, userId: user.id } })
                const granted = getKitCampaignGrantCount(campaign, order.items, received, remaining)
                if (granted) {
                    await tx.digitalKitGift.createMany({
                        data: Array.from({ length: granted }, () => ({ kitSlug: kit.slug, userId: user.id, email, message: campaign.message, campaignId: campaign.id, orderId: order.id })),
                    })
                }
                return granted
            })
            if (!count) continue
            await sendUserMails([email], buildKitGiftMail(kit.title, campaign.message, { giftsUrl: `${siteUrl}/User/Gifts`, brand, campaignTitle: campaign.title, count, boxArtUrl: `${siteUrl}${getKitBoxArtMailUrl(kit.slug)}` }))
        }
    } catch (error) {
        console.error('[kit-campaign] 確認入帳送數位套件失敗', order.id, error)
    }
}
