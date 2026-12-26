import { loadCouponDetail, requireCoupon } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'

// 站長：單張優惠券的發放名單與使用紀錄（含會員 Email，只給站長）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const coupon = await requireCoupon(event)
    return await loadCouponDetail(coupon.id)
})
