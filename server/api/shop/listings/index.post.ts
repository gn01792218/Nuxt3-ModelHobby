import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude, parseListingBody } from '@/server/utils/shopListing'
import { validateListingInput } from '~/utils/shopListing'

// 上架：選一筆「未組裝」購買紀錄建立商品，一筆購買紀錄只能有一個商品
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const input = parseListingBody(await readBody(event))

    const purchaseInfo = await prisma.purchaseInfo.findUnique({
        where: { id: input.purchaseInfoId },
        include: { listing: { select: { id: true } } },
    })
    if (!purchaseInfo) throw createError({ statusCode: 404, statusMessage: 'PurchaseInfo not found' })
    if (purchaseInfo.listing) throw createError({ statusCode: 409, message: '這筆購買紀錄已經上架過，請直接編輯該商品' })

    const error = validateListingInput(input, purchaseInfo)
    if (error) throw createError({ statusCode: 400, message: error })

    return await prisma.listing.create({
        data: { ...input, modelId: purchaseInfo.modelId },
        include: ownerListingInclude,
    })
})
