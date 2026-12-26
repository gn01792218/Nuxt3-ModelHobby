import { getPublicPromotions } from '@/server/utils/coupon'

// 前台宣傳的優惠（公開優惠碼與自動套用活動）：公開，只回給買家看的欄位，不含站長名稱、使用次數與會員專屬券
export default defineEventHandler(async () => {
    return await getPublicPromotions()
})
