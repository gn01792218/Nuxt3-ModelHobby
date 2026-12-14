import { prisma } from '@/server/utils/prisma'

// owner 讀取已儲存蝦皮範本的檔名與儲存時間（不含檔案內容）；包一層 template，沒儲存過為 null，讓前端能區分「沒有範本」與請求失敗
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const template = await prisma.shopeeExportTemplate.findUnique({
        where: { id: 1 },
        select: { fileName: true, updatedAt: true },
    })
    return { template }
})
