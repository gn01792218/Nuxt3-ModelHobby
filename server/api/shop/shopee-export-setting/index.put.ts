import { prisma } from '@/server/utils/prisma'
import { normalizeShopeeExportSetting, toShopeeExportSettingData, validateShopeeExportSetting } from '~/utils/shopeeExport'

// owner 設定蝦皮匯出設定（全站一筆）：分類代碼限數字或留空，物流只接受範本有的名稱，加價規則倍率 1～10 或正整數固定金額
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const setting = normalizeShopeeExportSetting({ categoryId: body?.categoryId ?? '', channels: body?.channels ?? [], priceRule: body?.priceRule ?? null })
    const error = validateShopeeExportSetting(setting)
    if (error) throw createError({ statusCode: 400, message: error })

    const data = toShopeeExportSettingData(setting)
    const saved = await prisma.shopeeExportSetting.upsert({
        where: { id: 1 },
        update: data,
        create: { id: 1, ...data },
    })
    return normalizeShopeeExportSetting(saved)
})
