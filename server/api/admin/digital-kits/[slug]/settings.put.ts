import { prisma } from '@/server/utils/prisma'
import { listAdminKits, requireKit } from '@/server/utils/digitalKit'
import { setNoStore } from '@/server/utils/order'
import { parseKitStockLimit } from '~/utils/digitalKit'

// 站長：設定套件的限量總數（null 不限）；可以設得比已送出的份數少，代表不再送出
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const kit = requireKit(event)
    const body = await readBody(event).catch(() => null)
    const stockLimit = requireValidInput(parseKitStockLimit(body?.stockLimit))
    await prisma.digitalKitSetting.upsert({ where: { kitSlug: kit.slug }, create: { kitSlug: kit.slug, stockLimit }, update: { stockLimit } })
    return await listAdminKits()
})
