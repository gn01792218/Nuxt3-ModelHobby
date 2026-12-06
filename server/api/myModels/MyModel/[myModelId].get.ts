import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

export default defineEventHandler(async (event)=>{
    //回傳完整購買紀錄（含進價），限站長
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.myModelId)
    const myModel = id ? await prisma.myModel.findUnique({
        where: { id },
        include: {
            size: true,
            finish_infos: true,
            purchase_infos: true,
        }
    }) : null
    if (!myModel) throw createError({ statusCode: 404, message: '找不到這個模型' })
    return myModel
})
