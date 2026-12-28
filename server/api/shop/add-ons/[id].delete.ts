import { prisma } from '@/server/utils/prisma'
import { isAddOnUsed, listAdminAddOns, requireAddOn } from '@/server/utils/addOn'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除加購活動；已有訂單用過的活動不能刪（保留紀錄），改用停用；訂單明細另存活動名稱快照
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const promotion = await requireAddOn(event)
    if (await isAddOnUsed(prisma, promotion.id)) throw createError({ statusCode: 409, message: '已有訂單用過這個加購活動，不能刪除，請改為停用' })
    await prisma.addOnPromotion.delete({ where: { id: promotion.id } }).catch(error => rethrowNotFound(error, '找不到這個加購活動，可能已被刪除'))
    return await listAdminAddOns()
})
