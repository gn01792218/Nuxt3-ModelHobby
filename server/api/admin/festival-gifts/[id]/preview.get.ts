import { buildFestivalGiftDetail, requireFestivalGift } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'

// 站長：預覽會員在領取頁看到的內容（活動停用、還沒開始也能看）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await buildFestivalGiftDetail(await requireFestivalGift(event))
})
