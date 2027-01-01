import { requireUser, setNoStore } from '@/server/utils/order'
import { createKitOrder } from '@/server/utils/kitShop'
import { parseKitCheckoutInput } from '~/utils/kitShop'

// 數位套件結帳：開放 Email 已驗證的會員，userId 與 Email 一律取自 token；跟實體訂單共用下單頻率限制與每人待付款上限
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    enforceOrderCreateRateLimit(event, user.id)
    setNoStore(event)
    const input = requireValidInput(parseKitCheckoutInput(await readBody(event).catch(() => null)))
    const orderNo = await createKitOrder(user, input)
    return { orderNo }
})
