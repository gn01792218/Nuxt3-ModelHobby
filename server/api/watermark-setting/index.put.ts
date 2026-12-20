import { prisma } from '@/server/utils/prisma'
import { normalizeWatermarkSetting, validateWatermarkSetting } from '~/utils/watermark'

// owner 設定浮水印樣式（全站一筆）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const setting = normalizeWatermarkSetting(await readBody(event))
    const error = validateWatermarkSetting(setting)
    if (error) throw createError({ statusCode: 400, message: error })

    const saved = await prisma.watermarkSetting.upsert({
        where: { id: 1 },
        update: setting,
        create: { id: 1, ...setting },
    })
    return normalizeWatermarkSetting(saved)
})
