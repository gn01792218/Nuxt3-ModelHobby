import { prisma } from '@/server/utils/prisma'

// owner 刪除已儲存的蝦皮範本；沒儲存過也視為成功
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    await prisma.shopeeExportTemplate.deleteMany({ where: { id: 1 } })
    return { ok: true }
})
