import { prisma } from '@/server/utils/prisma'
import { normalizeShopeeExportSetting } from '~/utils/shopeeExport'

// owner 讀取蝦皮匯出設定（全站一筆）；沒設定過時回傳預設值
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const setting = await prisma.shopeeExportSetting.findUnique({ where: { id: 1 } })
    return normalizeShopeeExportSetting(setting)
})
