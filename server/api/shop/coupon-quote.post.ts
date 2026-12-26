import { quoteCoupons } from '@/server/utils/coupon'
import { requireUser, setNoStore } from '@/server/utils/order'
import { ShippingMethod } from '~/data/shop'
import { parseCartItems } from '~/utils/order'

// 結帳的優惠試算：列出目前購物車可用的優惠券（自動套用、我的專屬券、輸入的優惠碼）與不能用的原因；限登入，userId 取自 token
// 輸入優惠碼時另外依帳號限制能試幾個不同代碼，避免暴力猜碼（同一個代碼重算不計次）；查不到的代碼一律回同一句，不透露代碼是否存在
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceCouponQuoteRateLimit(event, user.id)
    const body = await readBody(event)
    const code = typeof body?.code === 'string' && body.code.trim() ? body.code : null
    if (code) enforceCouponCodeRateLimit(event, user.id, code.trim().toUpperCase().slice(0, 32))
    const items = requireValidInput(parseCartItems(body?.items))
    const shippingMethod = body?.shippingMethod as ShippingMethod
    if (!Object.values(ShippingMethod).includes(shippingMethod)) throw createError({ statusCode: 400, message: '請選擇取貨方式' })
    return await quoteCoupons(user.id, items, shippingMethod, code)
})
