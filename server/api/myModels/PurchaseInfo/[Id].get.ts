import { purchaseInfoExtraCostsInclude } from '@/server/utils/purchaseInfoExtraCost'
import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 某個模型的所有購買紀錄（這裡的 Id 是模型 id）；回傳完整購買紀錄（含進價），限站長
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const modelId = parsePositiveInt(event.context.params?.Id)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })
    return await prisma.purchaseInfo.findMany({ where: { modelId }, include: purchaseInfoExtraCostsInclude })
})
