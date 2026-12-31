import { listAdminKitCampaigns } from '@/server/utils/kitCampaign'
import { setNoStore } from '@/server/utils/order'

// 站長：數位套件「買就送」活動清單（含站長名稱與送出份數）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminKitCampaigns()
})
