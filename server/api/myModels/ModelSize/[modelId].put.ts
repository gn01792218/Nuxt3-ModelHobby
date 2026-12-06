import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parseModelSizeInput } from '~/utils/modelInput'

// 修改模型尺寸：只接受白名單欄位，所屬模型不可更改
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const modelId = parsePositiveInt(event.context.params?.modelId)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型的尺寸資料' })
    const data = requireValidInput(parseModelSizeInput(await readBody(event)))

    return await prisma.modelSize.update({ where: { modelId }, data })
        .catch(error => rethrowNotFound(error, '找不到這個模型的尺寸資料'))
})
