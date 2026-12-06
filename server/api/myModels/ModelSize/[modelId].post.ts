import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parseModelSizeInput } from '~/utils/modelInput'

// 新增模型尺寸（一個模型一筆）：只接受白名單欄位
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const modelId = parsePositiveInt(event.context.params?.modelId)
    const model = modelId ? await prisma.myModel.findUnique({ where: { id: modelId }, select: { id: true } }) : null
    if (!modelId || !model) throw createError({ statusCode: 404, message: '找不到這個模型' })
    const data = requireValidInput(parseModelSizeInput(await readBody(event)))

    return await prisma.modelSize.create({ data: { ...data, modelId } }).catch((error) => {
        if (error?.code === 'P2002') throw createError({ statusCode: 409, message: '這個模型已經有尺寸資料，請改用修改' })
        throw error
    })
})
