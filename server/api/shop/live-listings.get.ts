import { getCachedPublicListings } from '@/server/utils/publicListings'
import { releaseExpiredOrders } from '@/server/utils/order'

// 公開商品列表（不走 CDN 快取）：購物車、運費設定要用最新的剩餘數量判斷（結帳頁由 checkout-data 一起回傳同樣內容），不能吃到 CDN 的舊資料
// 內容與 /api/shop/listings 相同（仍走伺服器端公開快取，寫入後即清除）；首頁、商店等展示用途走有 CDN 快取的 /api/shop/listings
export default defineEventHandler(async (event) => {
    //逾期未匯款的訂單順便取消並釋放保留數量（有釋放會清掉公開快取與 CDN 快取）
    await releaseExpiredOrders({ throttle: true })
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return getCachedPublicListings()
})
