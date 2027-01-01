import { fetchPublicListings, getCachedPublicListings } from '@/server/utils/publicListings'
import { releaseExpiredOrders } from '@/server/utils/order'
import { withPublicCdnCache } from '@/server/utils/cdnCache'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 公開商品列表：不帶 modelId 的全部清單走公開快取；帶 modelId 只查單一模型；兩者都走 CDN 快取（依 modelId 分開快取）
export default defineEventHandler(async (event) => {
    const { modelId: rawModelId } = getQuery(event)
    const modelId = parsePositiveInt(rawModelId)
    if (rawModelId !== undefined && !modelId) throw createError({ statusCode: 400, message: 'modelId 格式不正確' })
    //逾期未匯款的訂單順便取消並釋放保留數量（有釋放會清掉公開快取與 CDN 快取）
    await releaseExpiredOrders({ throttle: true })
    return withPublicCdnCache(event, modelId ? await fetchPublicListings(modelId) : await getCachedPublicListings())
})
