import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 公開：模型尺寸，沒有設定時回傳 null
export default defineEventHandler(async (event)=>{
    const modelId = parsePositiveInt(event.context.params?.modelId)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })
    return await prisma.modelSize.findUnique({ where: { modelId } })
})
