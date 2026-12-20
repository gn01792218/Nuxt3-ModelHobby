import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// owner 刪除浮水印：預設那組不能刪（所以至少會留一組）；Logo 檔由前端在成功後刪除，已上傳的圖片不受影響（浮水印已合成進圖檔）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: WATERMARK_NOT_FOUND })
    const { count } = await prisma.watermark.deleteMany({ where: { id, isDefault: false } })
    if (count === 0) {
        const exists = await prisma.watermark.findUnique({ where: { id }, select: { id: true } })
        if (exists) throw createError({ statusCode: 400, message: '預設浮水印不能刪除，請先把其他浮水印設為預設' })
        throw createError({ statusCode: 404, message: WATERMARK_NOT_FOUND })
    }
    return { id }
})
