import { getMyFestivalGiftStatus } from '@/server/utils/festivalGift'
import { requireUser, setNoStore } from '@/server/utils/order'

// 會員：自己在這個節慶禮的狀態（Email 是否驗證、領過什麼、已經有哪些選項裡的券；userId 取自 token）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return await getMyFestivalGiftStatus(event, user.id)
})
