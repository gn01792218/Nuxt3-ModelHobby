import { getPublicKitPromotions } from '@/server/utils/kitCampaign'

// 公開：進行中的數位套件「買就送」活動（買家看到的活動名稱、套件名稱、期間與上架中的活動商品）；不含站長名稱、祝福與送出份數，走公開快取
export default defineEventHandler(async () => {
    return await getPublicKitPromotions()
})
