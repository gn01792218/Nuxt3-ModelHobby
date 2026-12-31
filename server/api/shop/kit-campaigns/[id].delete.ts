import { prisma } from '@/server/utils/prisma'
import { listAdminKitCampaigns, requireKitCampaign } from '@/server/utils/kitCampaign'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除「買就送」活動；已送出的禮物保留（禮物記的活動 id 不設外鍵），之後確認入帳的訂單不再送
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const campaign = await requireKitCampaign(event)
    await prisma.digitalKitCampaign.delete({ where: { id: campaign.id } })
        .catch(error => rethrowNotFound(error, '找不到這個活動，可能已被刪除'))
    return await listAdminKitCampaigns()
})
