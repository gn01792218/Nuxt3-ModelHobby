import { getMyCoupons } from '@/server/utils/coupon'
import { requireUser, setNoStore } from '@/server/utils/order'

// 我的優惠券：發給登入者的專屬券與可用狀態（userId 取自 token）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return await getMyCoupons(user.id)
})
