import { requireUser, setNoStore } from '@/server/utils/order'
import { getCheckoutStatus } from '@/server/utils/checkout'

// 結帳狀態：賣家是否有使用中的收款帳號（只回布林值，不帶帳號內容）、登入者尚未確認付款的訂單筆數與件數（含賣貨便的另一個上限）
// 數位套件結帳視窗用；結帳頁改用一次載入全部的 checkout-data
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return getCheckoutStatus(user.id)
})
