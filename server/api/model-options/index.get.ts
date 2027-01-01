import { prisma } from '@/server/utils/prisma'
import { withPublicCdnCache } from '@/server/utils/cdnCache'
import { buildModelOptionLists, type ModelOptionLists } from '~/utils/modelOption'

// 公開：品牌、比例、題材的下拉選單清單（含系統保留選項），只有名稱，對所有訪客相同所以走公開快取與 CDN 快取
export default defineEventHandler(async (event): Promise<ModelOptionLists> => {
    const lists = await getCachedPublicData('model-options', async () => {
        const rows = await prisma.modelOption.findMany({ select: { id: true, kind: true, name: true, sortOrder: true } })
        return buildModelOptionLists(rows)
    })
    return withPublicCdnCache(event, lists)
})
