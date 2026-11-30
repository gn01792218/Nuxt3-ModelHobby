import { prisma } from '@/server/utils/prisma'
import { assertPurchaseInfoLinkable, parseFinishInfoBody } from '@/server/utils/finishInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 新增完成資訊（這裡的 id 是模型 id）
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const modelId = parsePositiveInt(event.context.params?.id)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })

    const data = parseFinishInfoBody(await readBody(event))
    await assertPurchaseInfoLinkable(modelId, data.purchaseInfoId)

    return await prisma.modelFinishInfo.create({
        data: { ...data, modelId },
    })
})
