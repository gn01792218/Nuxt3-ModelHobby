import { deleteUnusedAddOn, listAdminAddOns, requireAddOn } from '@/server/utils/addOn'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除加購活動；已有訂單用過的活動不能刪（保留紀錄），改用停用；訂單明細另存活動名稱快照
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const promotion = await requireAddOn(event)
    await deleteUnusedAddOn(promotion.id)
    return await listAdminAddOns()
})
