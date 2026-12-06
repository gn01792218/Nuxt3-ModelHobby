import { prisma } from '@/server/utils/prisma'
import { ownerListingInclude, parseBatchListingBody } from '@/server/utils/shopListing'
import { toBatchListingForm, validateListingInput } from '~/utils/shopListing'
import type { BatchListingResult } from '~/types/shop'

// 批次上架：能建的先建，不合法的（找不到、已上架、件數或狀態不符）回傳原因，不影響其他筆
export default defineEventHandler(async (event): Promise<BatchListingResult> => {
    await requireOwner(event)
    const { description, status, items } = parseBatchListingBody(await readBody(event))

    const purchaseInfos = await prisma.purchaseInfo.findMany({
        where: { id: { in: items.map(item => item.purchaseInfoId) } },
        include: { listing: { select: { id: true } } },
    })
    const purchaseInfoById = new Map(purchaseInfos.map(info => [info.id, info]))

    const failed: BatchListingResult['failed'] = []
    const inputs = items.flatMap((item) => {
        const purchaseInfo = purchaseInfoById.get(item.purchaseInfoId)
        const fail = (message: string) => {
            failed.push({ purchaseInfoId: item.purchaseInfoId, message })
            return []
        }
        if (!purchaseInfo) return fail('找不到這筆購買紀錄')
        if (purchaseInfo.listing) return fail('這筆購買紀錄已經上架過')
        const input = toBatchListingForm(item, { description, status })
        const error = validateListingInput(input, purchaseInfo)
        if (error) return fail(error)
        return [{ ...input, modelId: purchaseInfo.modelId }]
    })

    //合法的一次送出（交易模式連線每次查詢都要多等網路往返，不逐筆分開送）
    const created = inputs.length
        ? await prisma.$transaction(inputs.map(data => prisma.listing.create({ data, include: ownerListingInclude })))
        : []
    return { created, failed }
})
