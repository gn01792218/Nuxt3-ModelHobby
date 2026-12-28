import { listAdminAddOns } from '@/server/utils/addOn'
import { setNoStore } from '@/server/utils/order'

// 站長：加購活動清單（含站長名稱與被幾筆訂單用過）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminAddOns()
})
