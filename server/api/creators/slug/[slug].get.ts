import { getPublicCreatorBySlug } from '@/server/utils/creator'

// 單一頻道的公開資料（頻道頁）：簡介、社群連結；查無資料回 404（不寫快取）
export default defineEventHandler(async (event) => {
    const creator = await getPublicCreatorBySlug(String(event.context.params?.slug ?? ''))
    if (!creator) throw createError({ statusCode: 404, message: '找不到這個頻道' })
    return creator
})
