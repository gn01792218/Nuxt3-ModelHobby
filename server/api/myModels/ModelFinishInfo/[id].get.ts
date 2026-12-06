import { prisma } from '@/server/utils/prisma'
import { publicFinishInfoSelect } from '@/server/utils/myModel'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 公開：單筆完成資訊（這裡的 id 是完成資訊 id），只回公開欄位
export default defineEventHandler(async (event)=>{
    const id = parsePositiveInt(event.context.params?.id)
    const finishInfo = id ? await prisma.modelFinishInfo.findUnique({ where: { id }, select: publicFinishInfoSelect }) : null
    if (!finishInfo) throw createError({ statusCode: 404, message: '找不到這筆完成資訊' })
    return finishInfo
})
