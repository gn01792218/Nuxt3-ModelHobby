import { getOrderDetailResponse, parseOrderNoParam, releaseExpiredOrders, requireUser, setNoStore } from '@/server/utils/order'

// 訂單明細：只有下單者本人看得到（站長走 /api/shop/admin/orders）；待匯款時附上收款帳號
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    const orderNo = parseOrderNoParam(event)
    setNoStore(event)
    await releaseExpiredOrders()
    return await getOrderDetailResponse(orderNo, user.id)
})
