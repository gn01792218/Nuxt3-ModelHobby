import { prisma } from '@/server/utils/prisma'
import { adminOrderSelect, releaseExpiredOrders, setNoStore, toAdminOrder } from '@/server/utils/order'

// 站長訂單管理：全部訂單（新到舊）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await releaseExpiredOrders()
    const orders = await prisma.order.findMany({ select: adminOrderSelect, orderBy: { createdAt: 'desc' } })
    return orders.map(toAdminOrder)
})
