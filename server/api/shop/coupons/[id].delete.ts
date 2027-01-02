import { prisma } from '@/server/utils/prisma'
import { lockCoupon } from '@/server/utils/coupon'
import { listAdminCoupons, requireCoupon } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除優惠券；已有訂單用過或已有人領取模幣的券不能刪（保留使用紀錄），改用停用
// 先鎖住券再檢查，跟下單同一把鎖：同時有人用這張券下單時會等它完成，不會把剛寫入的使用紀錄一起刪掉
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const coupon = await requireCoupon(event)
    await prisma.$transaction(async (tx) => {
        await lockCoupon(tx, coupon.id)
        const used = await tx.couponRedemption.count({ where: { couponId: coupon.id } })
        if (used) throw createError({ statusCode: 409, message: '已有人使用或領取過這張優惠券，不能刪除，請改為停用' })
        await tx.coupon.delete({ where: { id: coupon.id } }).catch(error => rethrowNotFound(error, '找不到這張優惠券，可能已被刪除'))
    })
    return await listAdminCoupons()
})
