import { prisma } from '@/server/utils/prisma'
import { findUnreferencedDescriptionImages, ownerListingInclude, parseBatchEditListingBody } from '@/server/utils/shopListing'
import { toBatchEditListingForm, validateListingInput } from '~/utils/shopListing'
import { extractUploadedDescriptionImageFileNames } from '~/utils/extractImageFileNamesFromHtml'
import type { BatchEditListingResult } from '~/types/shop'

// 批次編輯已上架商品：能存的先存，不合法的（找不到、數量或狀態不符）回傳原因，不影響其他筆
// 有取代描述時，回傳舊描述中編輯器上傳、且已沒有任何地方引用的插圖，由前端在成功後刪 R2
export default defineEventHandler(async (event): Promise<BatchEditListingResult> => {
    await requireOwner(event)
    const { description, items } = parseBatchEditListingBody(await readBody(event))

    const listings = await prisma.listing.findMany({
        where: { id: { in: items.map(item => item.id) } },
        include: { purchaseInfo: true },
    })
    const listingById = new Map(listings.map(listing => [listing.id, listing]))

    const failed: BatchEditListingResult['failed'] = []
    const updates = items.flatMap((item) => {
        const listing = listingById.get(item.id)
        const fail = (message: string) => {
            failed.push({ id: item.id, message })
            return []
        }
        if (!listing) return fail('找不到這個商品')
        //綁定的購買紀錄不能更換
        const { purchaseInfoId: _purchaseInfoId, ...data } = toBatchEditListingForm(listing, item, description)
        const error = validateListingInput(data, listing.purchaseInfo, listing.reserved)
        if (error) return fail(error)
        return [{ id: listing.id, data, oldDescription: listing.description }]
    })

    //合法的一次送出（交易模式連線每次查詢都要多等網路往返，不逐筆分開送）
    const updated = updates.length
        ? await prisma.$transaction(updates.map(({ id, data }) => prisma.listing.update({ where: { id }, data, include: ownerListingInclude })))
        : []

    const orphanDescriptionImages = description === undefined
        ? []
        : await findUnreferencedDescriptionImages(updates.flatMap(({ oldDescription }) => extractUploadedDescriptionImageFileNames(oldDescription)))
    return { updated, failed, orphanDescriptionImages }
})
