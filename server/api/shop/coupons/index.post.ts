import { prisma } from '@/server/utils/prisma'
import { requireValidCouponScope, rethrowDuplicateCode, toAdminCoupon, toCouponData } from '@/server/utils/coupon'
import { setNoStore } from '@/server/utils/order'
import { parseCouponInput } from '~/utils/coupon'

// 站長：新增優惠券
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const input = requireValidInput(parseCouponInput(await readBody(event)))
    await requireValidCouponScope(input)
    const coupon = await prisma.coupon.create({ data: toCouponData(input), include: { _count: { select: { grants: true } } } })
        .catch(error => rethrowDuplicateCode(error, input.code))
    return toAdminCoupon(coupon)
})
