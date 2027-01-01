import { listAdminFestivalGifts } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'

// 站長：節慶禮清單（每個選項領走幾份、目前能不能領）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listAdminFestivalGifts()
})
