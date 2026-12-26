import { getOrderDetailResponse, parseOrderNoParam, requireUser, runOrderAction, setNoStore } from '@/server/utils/order'

// 買家的訂單動作（回報匯款、取消待付款訂單、確認收貨、回報補匯）：只能操作本人的訂單，有頻率限制
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    const orderNo = parseOrderNoParam(event)
    enforceOrderActionRateLimit(event, user.id)
    setNoStore(event)
    await runOrderAction(orderNo, user.id, 'buyer', await readBody(event))
    return await getOrderDetailResponse(orderNo, user.id)
})
