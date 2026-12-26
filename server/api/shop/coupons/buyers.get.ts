import { getCouponBuyers } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'

// 站長：下過單的會員（發會員專屬券時勾選），只給站長
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await getCouponBuyers()
})
