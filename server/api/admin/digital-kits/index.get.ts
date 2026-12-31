import { listAdminKits } from '@/server/utils/digitalKit'
import { setNoStore } from '@/server/utils/order'

// 站長：所有數位套件與送禮紀錄（含收禮者 Email）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminKits()
})
