import { listAdminCoupons } from '@/server/utils/couponAdmin'
import { setNoStore } from '@/server/utils/order'

// 站長：優惠券清單（含使用次數與發放人數）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminCoupons()
})
