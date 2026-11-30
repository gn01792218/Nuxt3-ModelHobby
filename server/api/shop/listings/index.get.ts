import { prisma } from '@/server/utils/prisma'
import { listingInclude } from '@/server/utils/shopListing'
import { isListingPurchasable, toPublicListing } from '~/utils/shopListing'
import { ListingStatus, type Listing } from '~/types/shop'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 公開商品列表：只回傳上架中且還有剩餘數量的商品；可帶 modelId 只查單一模型（展示頁販售中連結用）
export default defineEventHandler(async (event) => {
    const { modelId: rawModelId } = getQuery(event)
    const modelId = parsePositiveInt(rawModelId)
    if (rawModelId !== undefined && !modelId) throw createError({ statusCode: 400, message: 'modelId 格式不正確' })
    const listings = await prisma.listing.findMany({
        where: {
            status: ListingStatus.上架中,
            ...(modelId ? { modelId } : {}),
        },
        include: listingInclude,
        orderBy: { createdAt: 'desc' },
    })
    return listings
        .filter((listing) => isListingPurchasable(listing as unknown as Listing))
        .map(toPublicListing)
})
