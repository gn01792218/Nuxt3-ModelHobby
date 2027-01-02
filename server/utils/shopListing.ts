import { ListingStatus, SalesPlatform, type BatchEditListingItem, type BatchEditListingRequest, type BatchListingItem, type BatchListingRequest, type ListingFormRequest, type PlatformPriceRules } from '~/types/shop'
import { Prisma } from '@prisma/client'
import { MAX_BATCH_LISTINGS, getReservationConflict, getSyncedListingQuantity } from '~/utils/shopListing'
import { sanitizeDescriptionHtml } from '~/utils/sanitizeDescriptionHtml'
import { isBlankRichText } from '~/utils/richText'
import { extractImageFileNamesFromHtml } from '~/utils/extractImageFileNamesFromHtml'
import { normalizePlatformPriceRule, parsePlatformPriceInput } from '~/utils/platformPrice'
import { prisma } from '@/server/utils/prisma'
import { toYouTubeVideoIds } from '~/utils/youtube'
import { readCoinAmount } from '~/utils/coin'

// 每件回饋幾枚模幣：空值＝依全站回饋比例，0＝不回饋；不合法回 400
function readCoinRewardInput(value: unknown): number | null {
    const result = readCoinAmount(value, '回饋模幣')
    if (result.error !== undefined) throw createError({ statusCode: 400, message: result.error })
    return result.data
}

// 商品 API 回傳的關聯資料：購買紀錄只給狀態與件數，不外流進價等成本資訊
export const listingInclude = {
    model: {
        select: {
            id: true,
            name_zh: true,
            name_en: true,
            display_name: true,
            brand: true,
            scale: true,
            type: true,
            theme: true,
            main_img: true,
            finish_infos: { select: { id: true, gallery: true, finished_date: true } },
        },
    },
    //購買紀錄對應的完成資訊：商品沒有實拍照時用它的完成照，不用模型的其他完成作品；作者用於標題與分享文字
    purchaseInfo: { select: { id: true, status: true, amount: true, finishInfo: { select: { id: true, gallery: true, videos: true, creatorId: true, authorName: true } } } },
} as const

// 公開商品 API：多取模型建立者用來對應賣家的休假設定，回傳前由 withSellerVacation 拿掉
export const publicListingInclude = {
    ...listingInclude,
    model: { select: { ...listingInclude.model.select, userId: true } },
} as const

// 公開商品列表 API：明確列出商品欄位，不帶富文本描述（列表用不到、描述只在明細 API 回傳）；owner 內部欄位由 toPublicListing 拿掉
export const publicListingSummarySelect = {
    id: true,
    purchaseInfoId: true,
    modelId: true,
    title: true,
    price: true,
    shopeePrice: true,
    quantity: true,
    reserved: true,
    imgs: true,
    videos: true,
    meetupOnly: true,
    alsoOnShopee: true,
    coinReward: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    ...publicListingInclude,
} as const satisfies Prisma.ListingSelect

// 站長專用的商品 API（賣場管理、新增/修改商品）：模型完成資訊多帶名稱並依建立順序排列，給「對應完成資訊」下拉顯示名稱
export const ownerListingInclude = {
    ...listingInclude,
    model: {
        select: {
            ...listingInclude.model.select,
            finish_infos: { select: { id: true, gallery: true, finished_date: true, title: true }, orderBy: { id: 'asc' } },
        },
    },
} as const

// 前端傳來的上架表單轉成正確型別，富文本描述存檔前清洗
export function parseListingBody(body: any): ListingFormRequest {
    return {
        purchaseInfoId: Number(body?.purchaseInfoId),
        title: typeof body?.title === 'string' && body.title.trim() ? body.title.trim() : null,
        price: Number(body?.price),
        shopeePrice: parsePlatformPriceInput(body?.shopeePrice),
        coinReward: readCoinRewardInput(body?.coinReward),
        quantity: Number(body?.quantity),
        description: body?.description ? sanitizeDescriptionHtml(body.description) : null,
        imgs: Array.isArray(body?.imgs) ? body.imgs.filter((img: unknown) => typeof img === 'string') : [],
        videos: toYouTubeVideoIds(body?.videos),
        meetupOnly: Boolean(body?.meetupOnly),
        alsoOnShopee: Boolean(body?.alsoOnShopee),
        status: Number(body?.status),
    }
}

// 常用訊息範本：標題與內容都必填，內容存檔前清洗
export function parseListingTemplateBody(body: any) {
    const title = typeof body?.title === 'string' ? body.title.trim() : ''
    const content = body?.content ? sanitizeDescriptionHtml(body.content) : ''
    if (!title) throw createError({ statusCode: 400, message: '請輸入範本名稱' })
    if (isBlankRichText(content)) throw createError({ statusCode: 400, message: '請輸入範本內容' })
    return { title, content }
}

// 批次上架：欄位白名單轉換，描述只清洗一次；狀態限上架中/已下架，筆數 1～MAX_BATCH_LISTINGS、購買紀錄不可重複，不合格整批回 400
export function parseBatchListingBody(body: any): BatchListingRequest {
    const rawItems: unknown[] = Array.isArray(body?.items) ? body.items : []
    if (!rawItems.length) throw createError({ statusCode: 400, message: '請選擇要上架的購買紀錄' })
    if (rawItems.length > MAX_BATCH_LISTINGS) throw createError({ statusCode: 400, message: `一次最多上架 ${MAX_BATCH_LISTINGS} 筆` })

    const items: BatchListingItem[] = rawItems.map((item: any) => ({
        purchaseInfoId: Number(item?.purchaseInfoId),
        price: Number(item?.price),
        shopeePrice: parsePlatformPriceInput(item?.shopeePrice),
        coinReward: readCoinRewardInput(item?.coinReward),
        quantity: Number(item?.quantity),
        meetupOnly: Boolean(item?.meetupOnly),
        alsoOnShopee: Boolean(item?.alsoOnShopee),
    }))
    if (items.some(item => !Number.isInteger(item.purchaseInfoId) || item.purchaseInfoId <= 0)) {
        throw createError({ statusCode: 400, message: '購買紀錄不正確' })
    }
    if (new Set(items.map(item => item.purchaseInfoId)).size !== items.length) {
        throw createError({ statusCode: 400, message: '同一筆購買紀錄不能重複上架' })
    }
    //批次只能建立上架中或已下架的商品
    const status = Number(body?.status)
    if (status !== ListingStatus.上架中 && status !== ListingStatus.已下架) throw createError({ statusCode: 400, message: '商品狀態不正確' })
    return {
        description: body?.description ? sanitizeDescriptionHtml(body.description) : null,
        status,
        items,
    }
}

// 批次編輯：欄位白名單轉換；筆數 1～MAX_BATCH_LISTINGS、商品不可重複、狀態限上架中/已下架（已售完的商品由 toBatchEditListingForm 維持原狀態），不合格整批回 400
// 沒帶 description 代表不改描述；有帶就清洗一次後整段取代（空白視為 null）
export function parseBatchEditListingBody(body: any): BatchEditListingRequest {
    const rawItems: unknown[] = Array.isArray(body?.items) ? body.items : []
    if (!rawItems.length) throw createError({ statusCode: 400, message: '請選擇要編輯的商品' })
    if (rawItems.length > MAX_BATCH_LISTINGS) throw createError({ statusCode: 400, message: `一次最多編輯 ${MAX_BATCH_LISTINGS} 筆` })

    const items: BatchEditListingItem[] = rawItems.map((item: any) => ({
        id: Number(item?.id),
        price: Number(item?.price),
        shopeePrice: parsePlatformPriceInput(item?.shopeePrice),
        coinReward: readCoinRewardInput(item?.coinReward),
        quantity: Number(item?.quantity),
        meetupOnly: Boolean(item?.meetupOnly),
        alsoOnShopee: Boolean(item?.alsoOnShopee),
        status: Number(item?.status),
    }))
    if (items.some(item => !Number.isInteger(item.id) || item.id <= 0)) throw createError({ statusCode: 400, message: '商品不正確' })
    if (new Set(items.map(item => item.id)).size !== items.length) throw createError({ statusCode: 400, message: '同一個商品不能重複編輯' })
    if (items.some(item => item.status !== ListingStatus.上架中 && item.status !== ListingStatus.已下架)) {
        throw createError({ statusCode: 400, message: '商品狀態不正確' })
    }
    if (body?.description === undefined) return { items }
    const description = body.description ? sanitizeDescriptionHtml(body.description) : ''
    return { items, description: isBlankRichText(description) ? null : description }
}

// 描述插圖候選檔名中，沒被任何商品描述、完成資訊描述、常用上架訊息、商品狀況文字引用的（批次取代描述後要從 R2 刪掉的孤兒圖）
// 需在描述更新寫入後呼叫
export async function findUnreferencedDescriptionImages(fileNames: string[]): Promise<string[]> {
    const candidates = [...new Set(fileNames)]
    if (!candidates.length) return []
    const descriptionContains = { OR: candidates.map(fileName => ({ description: { contains: fileName } })) }
    const contentContains = { OR: candidates.map(fileName => ({ content: { contains: fileName } })) }
    const [listings, finishInfos, templates, conditionTexts] = await prisma.$transaction([
        prisma.listing.findMany({ where: descriptionContains, select: { description: true } }),
        prisma.modelFinishInfo.findMany({ where: descriptionContains, select: { description: true } }),
        prisma.listingTemplate.findMany({ where: contentContains, select: { content: true } }),
        prisma.listingConditionText.findMany({ where: contentContains, select: { content: true } }),
    ])
    const referenced = new Set([
        ...listings.map(item => item.description),
        ...finishInfos.map(item => item.description),
        ...templates.map(item => item.content),
        ...conditionTexts.map(item => item.content),
    ].flatMap(html => extractImageFileNamesFromHtml(html)))
    return candidates.filter(fileName => !referenced.has(fileName))
}

// 公開商品 API 計算外部平台比價售價用的加價規則查詢；與商品查詢一起放進 $transaction 批次送出
export const platformPriceRuleQuery = () => prisma.shopeeExportSetting.findUnique({
    where: { id: 1 },
    select: { priceRuleMode: true, priceRuleValue: true },
})

// 查詢結果轉成各平台的加價規則（只在 server 端使用，不回傳給前端）
export function toPlatformPriceRules(shopeeSetting: { priceRuleMode: string, priceRuleValue: number } | null): PlatformPriceRules {
    return { [SalesPlatform.蝦皮]: normalizePlatformPriceRule(shopeeSetting?.priceRuleMode, shopeeSetting?.priceRuleValue) }
}

// 鎖住商品列（SELECT ... FOR UPDATE，交易結束才釋放）：下單保留數量、修改商品或購買紀錄都要先鎖，
// 確保讀到的保留件數在寫入前不會被其他交易改掉；多筆時依 id 排序上鎖避免死結
export async function lockListings(tx: Prisma.TransactionClient, ids: number[]) {
    if (!ids.length) return
    const sorted = [...new Set(ids)].sort((a, b) => a - b)
    await tx.$queryRaw`SELECT id FROM "Listing" WHERE id IN (${Prisma.join(sorted)}) ORDER BY id FOR UPDATE`
}

// 修改或拆分已上架的購買紀錄時（需在 transaction 內呼叫）：先鎖住商品列，再用 getReservationConflict 擋掉會動到訂單保留件數的修改（回 409），
// 寫入後再呼叫 syncListingQuantity 把商品數量調降到不超過購買紀錄件數
export async function assertReservationKept(tx: Prisma.TransactionClient, purchaseInfoId: number, next: { amount: number, status: number }) {
    await tx.$queryRaw`SELECT id FROM "Listing" WHERE "purchaseInfoId" = ${purchaseInfoId} FOR UPDATE`
    const listing = await tx.listing.findUnique({ where: { purchaseInfoId }, select: { id: true, reserved: true } })
    if (!listing) return
    const error = getReservationConflict(listing.reserved, next)
    if (error) throw createError({ statusCode: 409, message: error })
}
export async function syncListingQuantity(tx: Prisma.TransactionClient, purchaseInfoId: number, amount: number) {
    const listing = await tx.listing.findUnique({ where: { purchaseInfoId }, select: { id: true, quantity: true, reserved: true } })
    if (!listing) return
    const quantity = getSyncedListingQuantity(listing, amount)
    if (quantity === null) return
    const { count } = await tx.listing.updateMany({ where: { id: listing.id, quantity: listing.quantity, reserved: listing.reserved }, data: { quantity } })
    if (!count) throw createError({ statusCode: 409, message: '商品剛被修改過，請重新整理後再試' })
}
