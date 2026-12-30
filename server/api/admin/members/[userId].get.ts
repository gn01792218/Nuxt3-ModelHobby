import { getAdminMemberDetail } from '@/server/utils/memberAdmin'
import { setNoStore } from '@/server/utils/order'
import { isUuid } from '~/utils/uuid'

// 單一會員詳細資料（限站長）：簡介、訂單、專屬券、用券紀錄、收藏；含個資，不快取
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const userId = event.context.params?.userId
    const detail = isUuid(userId) ? await getAdminMemberDetail(userId) : null
    if (!detail) throw createError({ statusCode: 404, message: '找不到這位會員，帳號可能已刪除' })
    return detail
})
