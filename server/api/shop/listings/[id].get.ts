import { prisma } from '@/server/utils/prisma'
import { listingInclude } from '@/server/utils/shopListing'
import { ListingStatus } from '~/types/shop'
import { isContactInfoConfigured } from '~/utils/shopContactInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { toPublicListing } from '~/utils/shopListing'

// 公開商品明細：已下架的商品不對外顯示，已售完仍可看到（標示售完）
// 一併帶出購買紀錄目前狀態對應的商品狀況文字（沒設定時為 null），以及賣家是否已設定聯絡資訊（不帶內容）
export default defineEventHandler(async (event) => {
    const id = parsePositiveInt(event.context.params?.id)
    const listing = id ? await prisma.listing.findUnique({
        where: { id },
        include: listingInclude,
    }) : null
    if (!listing || listing.status === ListingStatus.已下架) {
        throw createError({ statusCode: 404, statusMessage: 'Listing not found' })
    }
    const [condition, contactInfo] = await Promise.all([
        prisma.listingConditionText.findUnique({ where: { status: listing.purchaseInfo.status } }),
        prisma.shopContactInfo.findUnique({ where: { id: 1 } }),
    ])
    return {
        ...toPublicListing(listing),
        conditionText: condition?.content ?? null,
        hasContactInfo: isContactInfoConfigured(contactInfo),
    }
})
