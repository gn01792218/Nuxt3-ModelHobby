import { prisma } from '@/server/utils/prisma'
import { bytesToBase64 } from '~/utils/base64'

// owner 讀取已儲存的蝦皮範本檔（base64），匯出時在瀏覽器填資料；範本含賣場 ID，回應不准被快取
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    const template = await prisma.shopeeExportTemplate.findUnique({ where: { id: 1 } })
    if (!template) throw createError({ statusCode: 404, message: '尚未儲存蝦皮範本' })
    return { fileName: template.fileName, updatedAt: template.updatedAt, data: bytesToBase64(template.data) }
})
