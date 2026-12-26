import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude } from '@/server/utils/shopListing'
import { releaseExpiredOrders } from '@/server/utils/order'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 上架管理：owner 看全部商品（含已下架、已售完）；帶 modelId 時只回該模型的商品（我的模型詳細頁用）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    //逾期未匯款的訂單先取消，保留數量才會是最新的（1 分鐘內只查一次，失敗不擋住上架管理）
    await releaseExpiredOrders({ throttle: true })
    const modelId = parsePositiveInt(getQuery(event).modelId)
    return await prisma.listing.findMany({
        where: modelId ? { modelId } : undefined,
        include: ownerListingInclude,
        orderBy: { createdAt: 'desc' },
    })
})
