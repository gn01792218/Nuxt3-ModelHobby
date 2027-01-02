import { requireUser, setNoStore } from '@/server/utils/order'
import { getStoreCreditSummary } from '@/server/utils/storeCredit'

// 會員：自己的購物金餘額與最近的異動，限登入，userId 只取自 token
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return await getStoreCreditSummary(user.id)
})
