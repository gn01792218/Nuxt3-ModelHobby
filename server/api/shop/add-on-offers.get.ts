import { getPublicAddOnOffers } from '@/server/utils/addOn'

// 公開：進行中的加購活動（買家看到的名稱、說明、期間、最低金額、上架中的活動商品與加購品）；不含站長名稱與使用次數，走公開快取
export default defineEventHandler(async () => {
    return await getPublicAddOnOffers()
})
