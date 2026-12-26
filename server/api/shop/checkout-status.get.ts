import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { findActivePaymentInfo } from '@/server/utils/paymentAccount'
import { OrderStatus, PaymentMethod } from '~/types/order'
import { MAX_PENDING_MYSHIP_ORDERS, MAX_PENDING_ORDERS } from '~/utils/order'
import { isPaymentInfoConfigured } from '~/utils/shopPaymentInfo'

// 結帳頁需要的狀態：賣家是否有使用中的收款帳號（只回布林值，不帶帳號內容）、登入者還能不能再下待付款訂單（含賣貨便的另一個上限）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    const pendingWhere = { userId: user.id, status: OrderStatus.待付款 }
    const [paymentInfo, pendingOrders, pendingMyshipOrders] = await prisma.$transaction([
        findActivePaymentInfo(),
        prisma.order.count({ where: pendingWhere }),
        prisma.order.count({ where: { ...pendingWhere, paymentMethod: PaymentMethod.賣貨便 } }),
    ])
    return {
        paymentReady: isPaymentInfoConfigured(paymentInfo),
        pendingOrders,
        maxPendingOrders: MAX_PENDING_ORDERS,
        pendingMyshipOrders,
        maxPendingMyshipOrders: MAX_PENDING_MYSHIP_ORDERS,
    }
})
