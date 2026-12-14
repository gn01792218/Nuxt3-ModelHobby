import { prisma } from '@/server/utils/prisma'
import { parseShopeeTemplateUpload } from '~/utils/shopeeTemplateFile'

// owner 儲存/更換蝦皮範本檔（全站一筆）：限 .xlsx、大小上限；欄位格式由瀏覽器儲存前用 exceljs 檢查，匯出時也會再檢查
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const parsed = parseShopeeTemplateUpload(await readBody(event))
    if (typeof parsed === 'string') throw createError({ statusCode: 400, message: parsed })

    const data = { fileName: parsed.fileName, data: Buffer.from(parsed.bytes) }
    return await prisma.shopeeExportTemplate.upsert({
        where: { id: 1 },
        update: data,
        create: { id: 1, ...data },
        select: { fileName: true, updatedAt: true },
    })
})
