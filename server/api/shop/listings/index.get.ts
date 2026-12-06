import { fetchPublicListings, getCachedPublicListings } from '@/server/utils/publicListings'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 公開商品列表：不帶 modelId 的全部清單走公開快取；帶 modelId 只查單一模型
export default defineEventHandler(async (event) => {
    const { modelId: rawModelId } = getQuery(event)
    const modelId = parsePositiveInt(rawModelId)
    if (rawModelId !== undefined && !modelId) throw createError({ statusCode: 400, message: 'modelId 格式不正確' })
    if (!modelId) return await getCachedPublicListings()
    return await fetchPublicListings(modelId)
})
