import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude } from '@/server/utils/shopListing'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 上架管理：owner 看全部商品（含已下架、已售完）；帶 modelId 時只回該模型的商品（我的模型詳細頁用）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const modelId = parsePositiveInt(getQuery(event).modelId)
    return await prisma.listing.findMany({
        where: modelId ? { modelId } : undefined,
        include: ownerListingInclude,
        orderBy: { createdAt: 'desc' },
    })
})
