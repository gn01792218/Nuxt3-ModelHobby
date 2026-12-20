import { prisma } from '@/server/utils/prisma'
import { normalizeWatermarkSetting } from '~/utils/watermark'

// owner 讀取浮水印設定（全站一筆）；沒設定過時回傳預設值
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const setting = await prisma.watermarkSetting.findUnique({ where: { id: 1 } })
    return normalizeWatermarkSetting(setting)
})
