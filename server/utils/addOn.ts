import type { H3Event } from 'h3'
import type { AddOnItem, AddOnPromotion, Prisma } from '@prisma/client'
import { prisma } from '@/server/utils/prisma'
import { ListingStatus } from '~/types/shop'
import type { AddOnOffer, AddOnPromotionInput, AdminAddOnPromotion } from '~/types/addOn'
import { isAddOnOfferActive } from '~/utils/addOn'
import { getListingTitle } from '~/utils/shopListing'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 加購活動的 server 端流程：計價讀進行中的活動、前台公開資料、站長管理（呼叫端第一行要先 requireOwner）
// 計價規則在 utils/addOn.ts（前端共用），這裡只負責讀寫資料庫；說明見 docs/add-on.md

type AddOnDbClient = Prisma.TransactionClient | typeof prisma
type PromotionRow = AddOnPromotion & { items: AddOnItem[] }

const toIso = (value: Date | null) => value ? value.toISOString() : null

export function toAddOnOffer(row: PromotionRow): AddOnOffer {
    return {
        id: row.id,
        title: row.title,
        description: row.description,
        startsAt: toIso(row.startsAt),
        endsAt: toIso(row.endsAt),
        minMainAmount: row.minMainAmount,
        mainListingIds: row.mainListingIds,
        items: [...row.items].sort((a, b) => a.id - b.id).map(item => ({ listingId: item.listingId, price: item.price, limitPerMain: item.limitPerMain })),
    }
}

// 計價用：進行中的活動（啟用、已開始、未結束）；回傳 Prisma 查詢，可放進 $transaction([...]) 批次送出
export function findActiveAddOnPromotions(client: AddOnDbClient, now: Date) {
    return client.addOnPromotion.findMany({
        where: {
            isActive: true,
            AND: [
                { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
                { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
            ],
        },
        include: { items: true },
        orderBy: { id: 'asc' },
    })
}

export async function loadAddOnOffers(client: AddOnDbClient, now: Date): Promise<AddOnOffer[]> {
    return (await findActiveAddOnPromotions(client, now)).map(toAddOnOffer)
}

// 前台公開：進行中的活動，只帶上架中的商品與低於售價的加購價（已下架、刪除的商品 id 不公開）；不含站長名稱
// 走公開快取，快取裡保留尚未開始的活動，回應前再依目前時間過濾；商品、訂單與活動的寫入都會清掉公開快取
export async function getPublicAddOnOffers(): Promise<AddOnOffer[]> {
    const cached = await getCachedPublicData('add-on-offers', loadPublicAddOnOffers)
    const now = new Date()
    return cached.filter(offer => isAddOnOfferActive(offer, now))
}

async function loadPublicAddOnOffers(): Promise<AddOnOffer[]> {
    const rows = await prisma.addOnPromotion.findMany({
        where: { isActive: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
        include: { items: true },
        orderBy: { id: 'asc' },
    })
    const ids = [...new Set(rows.flatMap(row => [...row.mainListingIds, ...row.items.map(item => item.listingId)]))]
    const listings = ids.length
        ? await prisma.listing.findMany({ where: { id: { in: ids }, status: ListingStatus.上架中 }, select: { id: true, price: true } })
        : []
    const priceById = new Map(listings.map(listing => [listing.id, listing.price]))
    return rows.map(toAddOnOffer)
        .map(offer => ({
            ...offer,
            mainListingIds: offer.mainListingIds.filter(id => priceById.has(id)),
            items: offer.items.filter(item => priceById.has(item.listingId) && item.price < priceById.get(item.listingId)!),
        }))
        .filter(offer => offer.mainListingIds.length && offer.items.length)
}

// 各活動被幾筆訂單用過（訂單明細的 addOnPromotionIds 快照，不分訂單狀態）
async function countAddOnUsage(client: AddOnDbClient, promotionIds?: number[]): Promise<Map<number, number>> {
    const rows = await client.$queryRaw<{ id: number, count: bigint }[]>`
        SELECT "promotionId" AS "id", COUNT(DISTINCT "orderId") AS "count"
        FROM (SELECT "orderId", unnest("addOnPromotionIds") AS "promotionId" FROM "OrderItem") AS "usage"
        GROUP BY "promotionId"`
    const usage = new Map(rows.map(row => [Number(row.id), Number(row.count)]))
    if (promotionIds) for (const id of promotionIds) if (!usage.has(id)) usage.set(id, 0)
    return usage
}

export function toAdminAddOn(row: PromotionRow, usedCount: number): AdminAddOnPromotion {
    return { ...toAddOnOffer(row), name: row.name, isActive: row.isActive, usedCount, createdAt: row.createdAt.toISOString() }
}

export async function listAdminAddOns(): Promise<AdminAddOnPromotion[]> {
    const [rows, usage] = await Promise.all([
        prisma.addOnPromotion.findMany({ include: { items: true }, orderBy: { id: 'desc' } }),
        countAddOnUsage(prisma),
    ])
    return rows.map(row => toAdminAddOn(row, usage.get(row.id) ?? 0))
}

export async function getAdminAddOn(client: AddOnDbClient, id: number): Promise<AdminAddOnPromotion> {
    const row = await client.addOnPromotion.findUnique({ where: { id }, include: { items: true } })
    if (!row) throw createError({ statusCode: 404, message: '找不到這個加購活動，可能已被刪除' })
    const usage = await countAddOnUsage(client, [id])
    return toAdminAddOn(row, usage.get(id) ?? 0)
}

// 路由參數的活動 id：不合法或不存在一律回 404
export async function requireAddOn(event: H3Event) {
    const id = parsePositiveInt(event.context.params?.id)
    const row = id ? await prisma.addOnPromotion.findUnique({ where: { id }, include: { items: true } }) : null
    if (!row) throw createError({ statusCode: 404, message: '找不到這個加購活動，可能已被刪除' })
    return row
}

export async function isAddOnUsed(client: AddOnDbClient, id: number): Promise<boolean> {
    return (await client.orderItem.count({ where: { addOnPromotionIds: { has: id } } })) > 0
}

export function toAddOnData(input: AddOnPromotionInput) {
    return {
        name: input.name,
        title: input.title,
        description: input.description,
        isActive: input.isActive,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        minMainAmount: input.minMainAmount,
        mainListingIds: input.mainListingIds,
    }
}

// 新加入的商品要存在；新加入或改了加購價的加購品，加購價要低於商品目前售價
// 編輯時傳入目前的活動：原本就在活動裡、沒改價的商品不再檢查，商品被刪除或改價後仍能儲存（例如停用）；失效的商品由編輯視窗標示讓站長移除
export async function requireValidAddOnListings(client: AddOnDbClient, input: AddOnPromotionInput, current?: PromotionRow | null) {
    const previousItems = new Map((current?.items ?? []).map(item => [item.listingId, item.price]))
    const knownIds = new Set([...(current?.mainListingIds ?? []), ...previousItems.keys()])
    const addedIds = [...input.mainListingIds, ...input.items.map(item => item.listingId)].filter(id => !knownIds.has(id))
    const changedItems = input.items.filter(item => previousItems.get(item.listingId) !== item.price)
    const ids = [...new Set([...addedIds, ...changedItems.map(item => item.listingId)])]
    if (!ids.length) return
    const listings = await client.listing.findMany({
        where: { id: { in: ids } },
        select: { id: true, title: true, price: true, model: { select: { name_zh: true, display_name: true } } },
    })
    if (addedIds.some(id => !listings.some(listing => listing.id === id))) throw createError({ statusCode: 400, message: '有商品已被刪除，請重新選擇' })
    for (const item of changedItems) {
        const listing = listings.find(row => row.id === item.listingId)
        if (listing && item.price >= listing.price) {
            throw createError({ statusCode: 400, message: `「${getListingTitle(listing as never)}」的加購價必須低於目前售價 NT$ ${listing.price.toLocaleString('en-US')}` })
        }
    }
}
