import { prisma } from '@/server/utils/prisma'
import { listAdminKits, requireKit } from '@/server/utils/digitalKit'
import { setNoStore } from '@/server/utils/order'
import { parseKitSaleSetting } from '~/utils/kitShop'

// 站長：設定套件的販售（售價、上架中、模幣兌換價、商品說明）；上架中一定要有售價。下架不影響已成立的訂單
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const kit = requireKit(event)
    const body = await readBody(event).catch(() => null)
    const sale = requireValidInput(parseKitSaleSetting(body))
    await prisma.digitalKitSetting.upsert({ where: { kitSlug: kit.slug }, create: { kitSlug: kit.slug, ...sale }, update: sale })
    return await listAdminKits()
})
