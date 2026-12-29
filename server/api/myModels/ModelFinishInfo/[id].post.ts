import { prisma } from '@/server/utils/prisma'
import { assertCreatorExists } from '@/server/utils/creator'
import { assertPurchaseInfosLinkable, parseFinishInfoBody, syncFinishInfoPurchaseInfos } from '@/server/utils/finishInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 新增完成資訊（這裡的 id 是模型 id），同時設定對應的購買紀錄
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const modelId = parsePositiveInt(event.context.params?.id)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })
    const model = await prisma.myModel.findUnique({ where: { id: modelId }, select: { id: true } })
    if (!model) throw createError({ statusCode: 404, message: '找不到這個模型' })

    const { data, purchaseInfoIds } = parseFinishInfoBody(await readBody(event))
    await assertCreatorExists(data.creatorId)
    await assertPurchaseInfosLinkable(modelId, purchaseInfoIds)

    return await prisma.$transaction(async (tx) => {
        const created = await tx.modelFinishInfo.create({ data: { ...data, modelId } })
        await syncFinishInfoPurchaseInfos(tx, created.id, purchaseInfoIds)
        return created
    })
})
