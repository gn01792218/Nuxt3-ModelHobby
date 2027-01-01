import { getFestivalGiftChoices } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'

// 站長：新增／編輯節慶禮時可選的套件與會員專屬券
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await getFestivalGiftChoices()
})
