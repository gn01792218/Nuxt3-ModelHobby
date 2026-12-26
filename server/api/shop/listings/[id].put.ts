import { prisma } from '@/server/utils/prisma'
import { lockListings, ownerListingInclude, parseListingBody } from '@/server/utils/shopListing'
import { validateListingInput } from '~/utils/shopListing'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 編輯商品：改價、改數量、上下架等；綁定的購買紀錄不能更換
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個商品' })
    const { purchaseInfoId: _purchaseInfoId, ...input } = parseListingBody(await readBody(event))

    //先鎖住商品列再讀保留數量：檢查到寫入之間不會有新訂單加上保留，數量不會被改到低於保留件數
    return await prisma.$transaction(async (tx) => {
        await lockListings(tx, [id])
        const listing = await tx.listing.findUnique({
            where: { id },
            include: { purchaseInfo: true },
        })
        if (!listing) throw createError({ statusCode: 404, message: '找不到這個商品' })

        const error = validateListingInput(input, listing.purchaseInfo, listing.reserved)
        if (error) throw createError({ statusCode: 400, message: error })

        return await tx.listing.update({
            where: { id },
            data: input,
            include: ownerListingInclude,
        })
    }, { maxWait: 10000, timeout: 15000 })
})
