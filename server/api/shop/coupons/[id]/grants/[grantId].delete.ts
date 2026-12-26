import { prisma } from '@/server/utils/prisma'
import { loadCouponDetail, requireCoupon } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 站長：收回發給某位會員的專屬券（已用過的次數仍算在使用紀錄裡）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const coupon = await requireCoupon(event)
    const grantId = parsePositiveInt(event.context.params?.grantId)
    const { count } = grantId ? await prisma.couponGrant.deleteMany({ where: { id: grantId, couponId: coupon.id } }) : { count: 0 }
    if (!count) throw createError({ statusCode: 404, message: '找不到這筆發放紀錄，可能已被收回' })
    return await loadCouponDetail(coupon.id)
})
