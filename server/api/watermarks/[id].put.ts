import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { toWatermark } from '~/utils/watermark'

// owner 修改浮水印名稱與樣式
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: WATERMARK_NOT_FOUND })
    const data = parseWatermarkBody(await readBody(event))
    const updated = await prisma.watermark.update({ where: { id }, data })
        .catch(error => (error as { code?: string })?.code === 'P2025' ? rethrowNotFound(error, WATERMARK_NOT_FOUND) : rethrowDuplicateName(error))
    return toWatermark(updated)
})
