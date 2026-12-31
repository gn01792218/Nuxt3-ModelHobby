import { prisma } from '@/server/utils/prisma'
import { platformPriceRuleQuery, publicListingInclude, toPlatformPriceRules } from '@/server/utils/shopListing'
import { toVacationMap, vacationsQuery, withSellerVacation } from '@/server/utils/shopVacation'
import { ListingStatus } from '~/types/shop'
import { isContactInfoConfigured } from '~/utils/shopContactInfo'
import { releaseExpiredOrders } from '@/server/utils/order'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { toPublicListing } from '~/utils/shopListing'

// 公開商品明細：已下架的商品不對外顯示，已售完仍可看到（標示售完）
// 一併帶出購買紀錄目前狀態對應的商品狀況文字（沒設定時為 null），以及賣家是否已設定聯絡資訊（不帶內容）
// 外部平台比價售價需要加價規則（只帶出算好的售價，不帶規則本身）；賣家休假中時帶出賣家的休假設定（不帶賣家帳號）
// 查詢用 $transaction 批次送出：連線走 pgbouncer 時每次查詢都要多等幾趟網路往返，分開查會慢一倍以上；
// 狀況文字只有每種狀態一筆，直接全部取回再挑目前狀態那一筆，省掉「先查商品才知道狀態」的第二輪查詢
export default defineEventHandler(async (event) => {
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, statusMessage: 'Listing not found' })
    await releaseExpiredOrders({ throttle: true })
    const [listing, conditions, contactInfo, shopeeSetting, vacationRows] = await prisma.$transaction([
        prisma.listing.findUnique({ where: { id }, include: publicListingInclude }),
        prisma.listingConditionText.findMany({ select: { status: true, content: true } }),
        prisma.shopContactInfo.findUnique({ where: { id: 1 } }),
        platformPriceRuleQuery(),
        vacationsQuery(),
    ])
    if (!listing || listing.status === ListingStatus.已下架) {
        throw createError({ statusCode: 404, statusMessage: 'Listing not found' })
    }
    const condition = conditions.find(item => item.status === listing.purchaseInfo.status)
    return {
        ...toPublicListing(withSellerVacation(listing, toVacationMap(vacationRows)), toPlatformPriceRules(shopeeSetting)),
        conditionText: condition?.content ?? null,
        hasContactInfo: isContactInfoConfigured(contactInfo),
    }
})
