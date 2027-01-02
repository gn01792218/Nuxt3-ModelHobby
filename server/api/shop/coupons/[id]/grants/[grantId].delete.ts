import { prisma } from '@/server/utils/prisma'
import { lockCoupon } from '@/server/utils/coupon'
import { isCoinOnlyCoupon } from '~/utils/coupon'
import { loadCouponDetail, requireCoupon } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 站長：收回發給某位會員的專屬券（已用過的次數仍算在使用紀錄裡）
// 先鎖住券再刪除，跟下單同一把鎖：正在進行的下單會先完成，之後的下單就查不到發放紀錄
// 只送模幣的券發放時已入帳，不能收回（要扣回由站長在會員詳細資料調整模幣）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const coupon = await requireCoupon(event)
    if (isCoinOnlyCoupon(coupon)) throw createError({ statusCode: 409, message: '只送模幣的優惠券發放時已入帳，不能收回；要扣回請到會員詳細資料調整模幣' })
    const grantId = parsePositiveInt(event.context.params?.grantId)
    if (!grantId) throw createError({ statusCode: 404, message: '找不到這筆發放紀錄，可能已被收回' })
    const count = await prisma.$transaction(async (tx) => {
        await lockCoupon(tx, coupon.id)
        const { count } = await tx.couponGrant.deleteMany({ where: { id: grantId, couponId: coupon.id } })
        return count
    })
    if (!count) throw createError({ statusCode: 404, message: '找不到這筆發放紀錄，可能已被收回' })
    return await loadCouponDetail(coupon.id)
})
