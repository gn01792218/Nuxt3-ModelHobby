import { prisma } from '@/server/utils/prisma'
import { listingInclude, platformPriceRuleQuery, toPlatformPriceRules } from '@/server/utils/shopListing'
import { isListingPurchasable, toPublicListing } from '~/utils/shopListing'
import { ListingStatus, type Listing } from '~/types/shop'

// 公開商品列表：只回傳上架中且還有剩餘數量的商品，欄位經 toPublicListing 過濾；可帶 modelId 只查單一模型
// 外部平台比價售價需要加價規則，與商品一起用 $transaction 批次送出
export async function fetchPublicListings(modelId?: number) {
    const [listings, shopeeSetting] = await prisma.$transaction([
        prisma.listing.findMany({
            where: {
                status: ListingStatus.上架中,
                ...(modelId ? { modelId } : {}),
            },
            include: listingInclude,
            orderBy: { createdAt: 'desc' },
        }),
        platformPriceRuleQuery(),
    ])
    const rules = toPlatformPriceRules(shopeeSetting)
    return listings
        .filter((listing) => isListingPurchasable(listing as unknown as Listing))
        .map(listing => toPublicListing(listing, rules))
}

// 全部公開商品（首頁、商店、sitemap 每次都會用到）走公開快取
export function getCachedPublicListings() {
    return getCachedPublicData('listings', () => fetchPublicListings())
}
