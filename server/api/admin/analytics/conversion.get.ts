import { getListingConversions } from '@/server/utils/pageView'
import { parseNumberOption, RANK_RANGE_OPTIONS } from '~/utils/pageView'

// 後台商品轉換（限站長）：期間內每件商品的瀏覽、加入購物車、下單與成交，range 為 7/30 天或 0（全部）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const range = parseNumberOption(getQuery(event).range, RANK_RANGE_OPTIONS, 30)
    return { listings: await getListingConversions(range) }
})
