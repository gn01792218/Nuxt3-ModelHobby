import { prisma } from '@/server/utils/prisma'
import { platformPriceRuleQuery, publicListingSummarySelect, toPlatformPriceRules } from '@/server/utils/shopListing'
import { toVacationMap, vacationsQuery, withSellerVacation } from '@/server/utils/shopVacation'
import { isListingPurchasable, toPublicListing } from '~/utils/shopListing'
import { ListingStatus } from '~/types/shop'

// 公開商品列表：只回傳上架中且還有剩餘數量的商品，欄位經 toPublicListing 過濾；不帶富文本描述（明細 API 才有）；可帶 modelId 只查單一模型
// 外部平台比價售價需要加價規則、賣家休假要對應休假設定，與商品一起用 $transaction 批次送出
// 賣家休假中的商品照常列出（可瀏覽、加入購物車），帶上 sellerVacation 由前端標示與擋下結帳
export async function fetchPublicListings(modelId?: number) {
    const [listings, shopeeSetting, vacationRows] = await prisma.$transaction([
        prisma.listing.findMany({
            where: {
                status: ListingStatus.上架中,
                ...(modelId ? { modelId } : {}),
            },
            select: publicListingSummarySelect,
            orderBy: { createdAt: 'desc' },
        }),
        platformPriceRuleQuery(),
        vacationsQuery(),
    ])
    const rules = toPlatformPriceRules(shopeeSetting)
    const vacations = toVacationMap(vacationRows)
    return listings
        .filter(listing => isListingPurchasable(listing))
        .map(listing => toPublicListing(withSellerVacation(listing, vacations), rules))
}

// 全部公開商品（首頁、商店、sitemap 每次都會用到）走公開快取
export function getCachedPublicListings() {
    return getCachedPublicData('listings', () => fetchPublicListings())
}
