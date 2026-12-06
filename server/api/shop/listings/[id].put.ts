import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude, parseListingBody } from '@/server/utils/shopListing'
import { validateListingInput } from '~/utils/shopListing'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 編輯商品：改價、改數量、上下架等；綁定的購買紀錄不能更換
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個商品' })
    const { purchaseInfoId: _purchaseInfoId, ...input } = parseListingBody(await readBody(event))

    const listing = await prisma.listing.findUnique({
        where: { id },
        include: { purchaseInfo: true },
    })
    if (!listing) throw createError({ statusCode: 404, message: '找不到這個商品' })

    const error = validateListingInput(input, listing.purchaseInfo, listing.reserved)
    if (error) throw createError({ statusCode: 400, message: error })

    return await prisma.listing.update({
        where: { id },
        data: input,
        include: ownerListingInclude,
    })
})
