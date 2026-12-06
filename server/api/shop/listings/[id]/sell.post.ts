import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude } from '@/server/utils/shopListing'
import { splitPurchaseInfo } from '@/server/utils/splitPurchaseInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { getSoldPurchaseInfoData, parseSaleInput, planSale } from '~/utils/shopSale'
import { ModelStatus } from '~/types/model'

// 賣出商品（限站長）：部分賣出時拆一筆已賣出的購買紀錄、全部賣出時原紀錄改成已賣出，商品數量同步扣掉、賣完改成已售完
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
        const plan = planSale(listing, input.quantity)
        const soldData = getSoldPurchaseInfoData(input)
        const changed = () => createError({ statusCode: 409, message: '商品或購買紀錄剛被修改過，請重新整理後再試' })

        let soldId = listing.purchaseInfoId
        if (plan.splitPurchaseInfo) {
            const { created } = await splitPurchaseInfo(tx, listing.purchaseInfoId, input.quantity, ModelStatus.已賣出, {
                amount: listing.purchaseInfo.amount,
                status: listing.purchaseInfo.status,
            })
            await tx.purchaseInfo.update({ where: { id: created.id }, data: soldData })
            soldId = created.id
        }
        else {
            const { count } = await tx.purchaseInfo.updateMany({
                where: { id: listing.purchaseInfoId, amount: listing.purchaseInfo.amount, status: listing.purchaseInfo.status },
                data: soldData,
            })
            if (count === 0) throw changed()
        }

        const { count } = await tx.listing.updateMany({
            where: { id, quantity: listing.quantity, reserved: listing.reserved, status: listing.status },
            data: { quantity: plan.listingQuantity, status: plan.listingStatus },
        })
        if (count === 0) throw changed()

        //interactive transaction 只有一條連線，查詢依序送出
        const updatedListing = await tx.listing.findUniqueOrThrow({ where: { id }, include: ownerListingInclude })
        const purchaseInfos = await tx.purchaseInfo.findMany({ where: { id: { in: [...new Set([listing.purchaseInfoId, soldId])] } }, orderBy: { id: 'asc' } })
        return { listing: updatedListing, purchaseInfos }
    }, { timeout: 15000 })
})
