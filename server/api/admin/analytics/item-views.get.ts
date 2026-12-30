import { getItemViewCounts } from '@/server/utils/pageView'
import { VIEW_ITEM_KINDS, type ViewItemKind } from '~/utils/pageView'

// 後台卡片用的單項瀏覽次數（限站長）：kind 為 listing（商品）或 model（作品），回傳每一項的累計與最近 7 天次數
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const kind = getQuery(event).kind
    if (!VIEW_ITEM_KINDS.includes(kind as ViewItemKind)) {
        throw createError({ statusCode: 400, message: '不支援的類型' })
    }
    return { counts: await getItemViewCounts(kind as ViewItemKind) }
})
