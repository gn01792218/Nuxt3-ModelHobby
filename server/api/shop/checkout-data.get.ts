import { requireUser, setNoStore } from '@/server/utils/order'
import { getCheckoutData } from '@/server/utils/checkout'

// 結帳頁一次載入的資料（限登入）：公開商品（不走 CDN 快取，同 live-listings）、結帳狀態（同 checkout-status）、運費級距表、進行中的加購活動、全站休假設定
// 各部分的內容與過濾跟對應的單支 API 相同；含登入者的待付款狀況，回應一律不快取
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return getCheckoutData(user.id)
})
