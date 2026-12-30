import { getSourceStats } from '@/server/utils/pageView'
import { parseNumberOption, RANK_RANGE_OPTIONS } from '~/utils/pageView'

// 後台訪客來源（限站長）：期間內各來源的到訪次數（附前一段同長度期間），range 為 7/30 天或 0（全部）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const range = parseNumberOption(getQuery(event).range, RANK_RANGE_OPTIONS, 30)
    return { sources: await getSourceStats(range) }
})
