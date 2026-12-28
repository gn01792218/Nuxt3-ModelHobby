import { prisma } from '@/server/utils/prisma'
import { purchaseInfoExtraCostsInclude, toPurchaseInfoCreateData } from '@/server/utils/purchaseInfoExtraCost'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parsePurchaseInfoInput } from '~/utils/modelInput'

// 新增購買紀錄（這裡的 Id 是模型 id）：只接受白名單欄位，追加金額一起建立
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const modelId = parsePositiveInt(event.context.params?.Id)
    const model = modelId ? await prisma.myModel.findUnique({ where: { id: modelId }, select: { id: true } }) : null
    if (!modelId || !model) throw createError({ statusCode: 404, message: '找不到這個模型' })
    const data = requireValidInput(parsePurchaseInfoInput(await readBody(event)))

    return await prisma.purchaseInfo.create({ data: { ...toPurchaseInfoCreateData(data), modelId }, include: purchaseInfoExtraCostsInclude })
})
