import { createOrder, requireUser, setNoStore } from '@/server/utils/order'
import { parseCheckoutInput } from '~/utils/order'

// 結帳建立訂單：開放所有登入者，userId 與通知信 Email 一律取自 token；有頻率限制與每人待付款訂單上限，避免惡意下單鎖住庫存
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    enforceOrderCreateRateLimit(event, user.id)
    setNoStore(event)
    const input = requireValidInput(parseCheckoutInput(await readBody(event)))
    const orderNo = await createOrder(user, input)
    return { orderNo }
})
