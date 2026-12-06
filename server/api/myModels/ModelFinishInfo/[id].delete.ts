import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 刪除完成資訊（這裡的 id 是完成資訊 id）；對應它的購買紀錄由資料庫自動清空對應
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    const finishInfo = id ? await prisma.modelFinishInfo.findUnique({ where: { id }, select: { id: true } }) : null
    if (!id || !finishInfo) throw createError({ statusCode: 404, message: '找不到這筆完成資訊' })

    return await prisma.modelFinishInfo.delete({ where: { id } })
})
