import { prisma } from '@/server/utils/prisma'
import { getAdminAddOn, requireValidAddOnListings, toAddOnData } from '@/server/utils/addOn'
import { setNoStore } from '@/server/utils/order'
import { parseAddOnPromotionInput } from '~/utils/addOn'

// 站長：新增加購活動；商品要存在、加購價要低於目前售價（成功後公開快取自動清除）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const input = requireValidInput(parseAddOnPromotionInput(await readBody(event)))
    return await prisma.$transaction(async (tx) => {
        await requireValidAddOnListings(tx, input)
        const created = await tx.addOnPromotion.create({
            data: { ...toAddOnData(input), items: { create: input.items } },
        })
        return await getAdminAddOn(tx, created.id)
    })
})
