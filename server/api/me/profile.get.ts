import { requireUser, setNoStore } from '@/server/utils/order'
import { myProfileQuery } from '@/server/utils/memberProfile'
import { toMyProfile } from '~/utils/member'
import type { MemberProfileInput } from '~/types/member'

// 會員自己的暱稱與簡介（限登入，userId 只取自 token）；沒設定過回空字串；頁首開頁時改由 /api/me/summary 一起回
export default defineEventHandler(async (event): Promise<MemberProfileInput> => {
    const user = await requireUser(event)
    setNoStore(event)
    return toMyProfile(await myProfileQuery(user.id))
})
