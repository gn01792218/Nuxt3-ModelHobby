import { ListingStatus } from '~/types/shop'
import { prisma } from '@/server/utils/prisma'
import { purchaseInfoDetailsInclude } from '@/server/utils/purchaseInfoDetails'
import { toPublicModelListItem } from '~/utils/publicModelList'

// 公開 API 的購買紀錄只帶前台需要的欄位（狀態、件數），進價、賣出價、購買商家/平台、日期一律不外流
export const publicPurchaseInfoSelect = {
    id: true,
    modelId: true,
    status: true,
    amount: true,
} as const

// 公開 API 的完成資訊：明確列出欄位，不帶對應的購買紀錄 id（後台才需要）
export const publicFinishInfoSelect = {
    id: true,
    title: true,
    finished_date: true,
    description: true,
    process_imgs: true,
    gallery: true,
    videos: true,
    modelId: true,
    creatorId: true,
    authorName: true,
} as const

// 公開模型清單（任何訪客、每一頁 SSR 都會寫進頁面原始碼）只帶前台會用到的模型：有完成照（展示用）、有上架中商品（商品收藏按鈕）、有人收藏（收藏清單）
export const publicModelListWhere = {
    OR: [
        { finish_infos: { some: { gallery: { isEmpty: false } } } },
        { listings: { some: { status: ListingStatus.上架中 } } },
        { favorites: { some: {} } },
    ],
}

// 收藏只回數量（回傳前經 withFavoriteCount 轉成 favoriteCount），不回收藏者的 userId；登入者自己收藏了哪些走 GET /api/favorites/mine
export const favoriteCountSelect = { select: { favorites: true } } as const

// 公開模型清單的欄位：只留卡片、篩選、排行、搜尋要用的；完成描述、過程照、尺寸、購買紀錄等詳細資料改由展示頁單獨抓（publicModelInclude）
// 完成照回傳前只留第一張（toPublicModelListItem）
export const publicModelListSelect = {
    id: true,
    name_zh: true,
    name_en: true,
    display_name: true,
    article_number: true,
    brand: true,
    scale: true,
    type: true,
    theme: true,
    main_img: true,
    videos: true,
    finish_infos: { select: { id: true, title: true, finished_date: true, gallery: true, videos: true, modelId: true, creatorId: true, authorName: true } },
    _count: favoriteCountSelect,
} as const

// 單一模型的公開詳細資料（展示頁）與站長版的關聯資料（完整購買紀錄與完成資訊）
export const publicModelInclude = {
    size: true,
    finish_infos: { select: publicFinishInfoSelect },
    purchase_infos: { select: publicPurchaseInfoSelect },
    _count: favoriteCountSelect,
} as const

export const ownerModelInclude = {
    size: true,
    finish_infos: true,
    purchase_infos: { include: purchaseInfoDetailsInclude },
    _count: favoriteCountSelect,
} as const

// 公開模型清單（全站 SSR 與 sitemap 共用）走公開快取
export function getCachedPublicModelList() {
    return getCachedPublicData('models', async () => {
        const models = await prisma.myModel.findMany({
            where: publicModelListWhere,
            select: publicModelListSelect,
        })
        return models.map(toPublicModelListItem)
    })
}
