import { prisma } from '@/server/utils/prisma'
import { lockCoupon, requireValidCouponScope, rethrowDuplicateCode, toAdminCoupon, toCouponData } from '@/server/utils/coupon'
import { requireCoupon } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'
import { isCoinOnlyCoupon, parseCouponInput } from '~/utils/coupon'

// 站長：編輯優惠券；已成立的訂單存的是快照，改券不影響已下單的金額
// 已發給會員或已有人使用的券不能改發放方式，也不能在「只送模幣」與其他折扣方式之間切換（避免發放名單或使用紀錄跟券的類型對不上）；先鎖住券再檢查，跟下單、發放同一把鎖
// 先取選項共用鎖再鎖券（跟選項改名同樣先取選項鎖），鎖住後重新讀取券再檢查範圍：改名同步券的範圍不會被這次寫入蓋回舊名稱
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const current = await requireCoupon(event)
    const input = requireValidInput(parseCouponInput(await readBody(event)))
    const coupon = await prisma.$transaction(async (tx) => {
        await lockModelOptions(tx, 'shared')
        await lockCoupon(tx, current.id)
        const latest = await tx.coupon.findUnique({ where: { id: current.id } })
        if (!latest) throw createError({ statusCode: 404, message: '找不到這張優惠券，可能已被刪除' })
        await requireValidCouponScope(tx, input, latest)
        if (input.distribution !== latest.distribution || isCoinOnlyCoupon(input) !== isCoinOnlyCoupon(latest)) {
            const grants = await tx.couponGrant.count({ where: { couponId: current.id } })
            const redemptions = await tx.couponRedemption.count({ where: { couponId: current.id } })
            if (grants || redemptions) throw createError({ statusCode: 409, message: '已發放或已有人使用的優惠券不能改發放方式或改成／改掉「只送模幣」，請另外新增一張' })
        }
        return await tx.coupon.update({ where: { id: current.id }, data: toCouponData(input), include: { _count: { select: { grants: true } } } })
    }, MODEL_OPTION_TX_OPTIONS).catch(error => rethrowDuplicateCode(error, input.code))
    return toAdminCoupon(coupon)
})
