import { claimFestivalGift } from '@/server/utils/festivalGift'
import { requireUser, setNoStore } from '@/server/utils/order'

// 會員：領取節慶禮（userId 取自 token、Email 要已驗證、每人每個活動一次；加頻率限制，先計次再查活動）
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceFestivalGiftClaimRateLimit(event, user.id)
    const body = await readBody(event).catch(() => null)
    return await claimFestivalGift(event, user, body?.option)
})
