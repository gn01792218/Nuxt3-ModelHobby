import { grantCoupon, requireCoupon } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'
import { parseGrantEmails } from '~/utils/coupon'

// 站長：發會員專屬券（userIds 從買家清單勾選、emails 為輸入的 Email）；找不到帳號的 Email 只回給站長，新發的會員寄信通知
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const coupon = await requireCoupon(event)
    const body = await readBody(event)
    const emails = requireValidInput(parseGrantEmails(body?.emails))
    return await grantCoupon(coupon.id, body?.userIds ?? [], emails)
})
