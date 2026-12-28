import { prisma } from '@/server/utils/prisma'
import { getAdminAddOn, requireAddOn, requireValidAddOnListings, toAddOnData } from '@/server/utils/addOn'
import { setNoStore } from '@/server/utils/order'
import { parseAddOnPromotionInput } from '~/utils/addOn'

// 站長：編輯加購活動；已成立的訂單存的是快照，改活動不影響已下單的金額
// 原本就在活動裡、沒改價的商品不再檢查（商品被刪除或改價後仍能停用活動），加購品整批換成這次送出的內容
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const current = await requireAddOn(event)
    const input = requireValidInput(parseAddOnPromotionInput(await readBody(event)))
    return await prisma.$transaction(async (tx) => {
        await requireValidAddOnListings(tx, input, current)
        await tx.addOnPromotion.update({ where: { id: current.id }, data: toAddOnData(input) })
            .catch(error => rethrowNotFound(error, '找不到這個加購活動，可能已被刪除'))
        await tx.addOnItem.deleteMany({ where: { promotionId: current.id } })
        await tx.addOnItem.createMany({ data: input.items.map(item => ({ ...item, promotionId: current.id })) })
        return await getAdminAddOn(tx, current.id)
    })
})
