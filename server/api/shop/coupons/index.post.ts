import { prisma } from '@/server/utils/prisma'
import { requireValidCouponScope, rethrowDuplicateCode, toAdminCoupon, toCouponData } from '@/server/utils/coupon'
import { setNoStore } from '@/server/utils/order'
import { parseCouponInput } from '~/utils/coupon'

// 站長：新增優惠券；取得選項共用鎖再檢查範圍並寫入，跟選項改名（同步券的範圍）不會交錯
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const input = requireValidInput(parseCouponInput(await readBody(event)))
    const coupon = await prisma.$transaction(async (tx) => {
        await lockModelOptions(tx, 'shared')
        await requireValidCouponScope(tx, input)
        return await tx.coupon.create({ data: toCouponData(input), include: { _count: { select: { grants: true } } } })
    }, MODEL_OPTION_TX_OPTIONS).catch(error => rethrowDuplicateCode(error, input.code))
    return toAdminCoupon(coupon)
})
