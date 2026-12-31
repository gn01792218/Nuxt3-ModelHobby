import { prisma } from '@/server/utils/prisma'
import { listAdminKitCampaigns, requireKitCampaign, requireValidKitCampaign, toKitCampaignData } from '@/server/utils/kitCampaign'
import { setNoStore } from '@/server/utils/order'
import { parseKitCampaignInput } from '~/utils/kitCampaign'

// 站長：編輯「買就送」活動；已送出的禮物不受影響，之後確認入帳的訂單依新設定判斷
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const current = await requireKitCampaign(event)
    const input = requireValidInput(parseKitCampaignInput(await readBody(event)))
    await requireValidKitCampaign(input, current)
    await prisma.digitalKitCampaign.update({ where: { id: current.id }, data: toKitCampaignData(input) })
        .catch(error => rethrowNotFound(error, '找不到這個活動，可能已被刪除'))
    return await listAdminKitCampaigns()
})
