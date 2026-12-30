import { getTopViewItems } from '@/server/utils/pageView'
import { parseNumberOption, RANK_RANGE_OPTIONS } from '~/utils/pageView'

// 後台熱門排行（限站長）：期間內瀏覽次數最多的頁面類型、商品與作品（附前一段同長度期間的次數），range 為 7/30 天或 0（全部）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const range = parseNumberOption(getQuery(event).range, RANK_RANGE_OPTIONS, 30)
    return await getTopViewItems(range)
})
