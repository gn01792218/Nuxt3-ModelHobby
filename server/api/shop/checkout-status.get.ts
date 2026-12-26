import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { OrderStatus } from '~/types/order'
import { MAX_PENDING_ORDERS } from '~/utils/order'
import { isPaymentInfoConfigured } from '~/utils/shopPaymentInfo'

// 結帳頁需要的狀態：賣家是否已設定收款帳號（只回布林值，不帶帳號內容）、登入者還能不能再下待付款訂單
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    const [paymentInfo, pendingOrders] = await prisma.$transaction([
        prisma.shopPaymentInfo.findUnique({ where: { id: 1 } }),
        prisma.order.count({ where: { userId: user.id, status: OrderStatus.待付款 } }),
    ])
    return { paymentReady: isPaymentInfoConfigured(paymentInfo), pendingOrders, maxPendingOrders: MAX_PENDING_ORDERS }
})
