import { prisma } from '@/server/utils/prisma'
import { listAdminKitCampaigns, requireValidKitCampaign, toKitCampaignData } from '@/server/utils/kitCampaign'
import { setNoStore } from '@/server/utils/order'
import { parseKitCampaignInput } from '~/utils/kitCampaign'

// 站長：新增「買就送」活動；套件要存在、活動商品要上架中（成功後公開快取自動清除）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const input = requireValidInput(parseKitCampaignInput(await readBody(event)))
    await requireValidKitCampaign(input)
    await prisma.digitalKitCampaign.create({ data: toKitCampaignData(input) })
    return await listAdminKitCampaigns()
})
