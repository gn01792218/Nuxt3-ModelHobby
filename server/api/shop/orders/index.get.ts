import { prisma } from '@/server/utils/prisma'
import { orderSelect, releaseExpiredOrders, requireUser, setNoStore } from '@/server/utils/order'

// 我的訂單：只回登入者本人的訂單（新到舊）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    await releaseExpiredOrders()
    return await prisma.order.findMany({ where: { userId: user.id }, select: orderSelect, orderBy: { createdAt: 'desc' } })
})
