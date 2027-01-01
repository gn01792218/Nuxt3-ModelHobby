import { listFestivalGiftClaims, requireFestivalGift } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'

// 站長：這個節慶禮誰領了什麼（含 Email）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listFestivalGiftClaims(await requireFestivalGift(event))
})
