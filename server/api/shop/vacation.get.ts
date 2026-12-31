import { getPublicSiteVacation } from '@/server/utils/shopVacation'

// 公開：全站休假設定（只有開啟中的說明與日期），走公開快取；賣家自己的休假設定隨公開商品 API 帶出
export default defineEventHandler(async () => {
    return await getPublicSiteVacation()
})
