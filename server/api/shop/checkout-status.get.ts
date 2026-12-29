import { getUserHoldStatus, requireUser, setNoStore } from '@/server/utils/order'
import { findActivePaymentInfo } from '@/server/utils/paymentAccount'
import { MAX_HELD_ITEM_QUANTITY, MAX_PENDING_MYSHIP_ORDERS, MAX_PENDING_ORDERS } from '~/utils/order'
import { isPaymentInfoConfigured } from '~/utils/shopPaymentInfo'

// 結帳頁需要的狀態：賣家是否有使用中的收款帳號（只回布林值，不帶帳號內容）、登入者尚未確認付款的訂單筆數與件數（含賣貨便的另一個上限）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    const [paymentInfo, hold] = await Promise.all([findActivePaymentInfo(), getUserHoldStatus(user.id)])
    return {
        paymentReady: isPaymentInfoConfigured(paymentInfo),
        ...hold,
        maxPendingOrders: MAX_PENDING_ORDERS,
        maxHeldQuantity: MAX_HELD_ITEM_QUANTITY,
        maxPendingMyshipOrders: MAX_PENDING_MYSHIP_ORDERS,
    }
})
