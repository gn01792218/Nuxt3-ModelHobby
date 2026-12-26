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
        return [{ id: listing.id, data, oldDescription: listing.description, reserved: listing.reserved, purchaseInfo: listing.purchaseInfo }]
    })

    //合法的一次送出（交易模式連線每次查詢都要多等網路往返，不逐筆分開送）；用條件式更新，檢查後保留數量或購買紀錄被改過（例如剛有人下單）的那筆不寫入
    const counts = updates.length
        ? await prisma.$transaction(updates.map(({ id, data, reserved, purchaseInfo }) => prisma.listing.updateMany({
            where: { id, reserved, purchaseInfo: { is: { amount: purchaseInfo.amount, status: purchaseInfo.status } } },
            data,
        })))
        : []
    const saved = updates.filter((update, index) => {
        if (counts[index].count) return true
        failed.push({ id: update.id, message: '商品剛被修改或有新訂單，請重新整理後再試' })
        return false
    })
    const savedIds = saved.map(({ id }) => id)
    const rows = savedIds.length ? await prisma.listing.findMany({ where: { id: { in: savedIds } }, include: ownerListingInclude }) : []
    const updated = savedIds.flatMap(id => rows.filter(row => row.id === id))

    const orphanDescriptionImages = description === undefined
        ? []
        : await findUnreferencedDescriptionImages(saved.flatMap(({ oldDescription }) => extractUploadedDescriptionImageFileNames(oldDescription)))
    return { updated, failed, orphanDescriptionImages }
})
