import { getMyFestivalGiftNotice } from '@/server/utils/festivalGift'
import { requireUser, setNoStore } from '@/server/utils/order'

// 會員：進行中的節慶禮裡自己還沒領的與已經領過的（頭像提示、橫幅用；userId 取自 token）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return await getMyFestivalGiftNotice(user.id)
})
