import { getViewSummary } from '@/server/utils/pageView'
import { parseNumberOption, TREND_DAY_OPTIONS } from '~/utils/pageView'

// 後台瀏覽統計摘要（限站長）：今天、累計與最近 days 天（7/30/90）的每日數字
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const days = parseNumberOption(getQuery(event).days, TREND_DAY_OPTIONS, 30)
    return await getViewSummary(days)
})
