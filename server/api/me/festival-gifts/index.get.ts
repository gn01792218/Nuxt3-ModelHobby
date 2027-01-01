import { listUnclaimedFestivalGifts } from '@/server/utils/festivalGift'
import { requireUser, setNoStore } from '@/server/utils/order'

// 會員：進行中、自己還沒領的節慶禮（頭像提示用；userId 取自 token）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    return await listUnclaimedFestivalGifts(user.id)
})
