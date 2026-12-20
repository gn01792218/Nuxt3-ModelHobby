import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { toWatermark } from '~/utils/watermark'

// owner 把指定浮水印設為預設（同一個交易內取消其他組的預設，維持恰好一組），回傳更新後的完整清單
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: WATERMARK_NOT_FOUND })
    await prisma.$transaction([
        prisma.watermark.update({ where: { id }, data: { isDefault: true } }),
        prisma.watermark.updateMany({ where: { id: { not: id }, isDefault: true }, data: { isDefault: false } }),
    ]).catch(error => rethrowNotFound(error, WATERMARK_NOT_FOUND))
    return (await listWatermarks()).map(toWatermark)
})
