import { purchaseInfoDetailsInclude, replacePurchaseInfoSellingFees } from '@/server/utils/purchaseInfoDetails'
import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude } from '@/server/utils/shopListing'
import { applyListingSale } from '@/server/utils/listingSale'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { getSoldPurchaseInfoData, parseSaleInput } from '~/utils/shopSale'

// 賣出商品（限站長）：可一併記手續費與賣出備註；部分賣出時拆一筆已賣出的購買紀錄、全部賣出時原紀錄改成已賣出，商品數量同步扣掉、賣完改成已售完
// 全部在同一個 transaction，購買紀錄與商品都用條件式更新，資料在送出前被改過就回 409
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個商品' })
    const body = await readBody(event)

    return await prisma.$transaction(async (tx) => {
        const listing = await tx.listing.findUnique({ where: { id }, include: { purchaseInfo: true } })
        if (!listing) throw createError({ statusCode: 404, message: '找不到這個商品' })
        const input = requireValidInput(parseSaleInput(body, listing))
        const { soldPurchaseInfoId } = await applyListingSale(tx, listing, input.quantity, getSoldPurchaseInfoData(input))
        //手續費記在已賣出的那筆（拆出的新紀錄或整筆賣出的原紀錄）
        await replacePurchaseInfoSellingFees(tx, soldPurchaseInfoId, input.sellingFees)

        //interactive transaction 只有一條連線，查詢依序送出
        const updatedListing = await tx.listing.findUniqueOrThrow({ where: { id }, include: ownerListingInclude })
        const purchaseInfos = await tx.purchaseInfo.findMany({ where: { id: { in: [...new Set([listing.purchaseInfoId, soldPurchaseInfoId])] } }, orderBy: { id: 'asc' }, include: purchaseInfoDetailsInclude })
        return { listing: updatedListing, purchaseInfos }
    }, { timeout: 15000 })
})
