import { prisma } from '@/server/utils/prisma'
import { publicModelInclude } from '@/server/utils/myModel'

// 公開模型列表（首頁、藝廊等，SSR 會寫進頁面原始碼）：購買紀錄只帶狀態與件數，完整資料走站長專用的 /api/myModels/admin
export default defineEventHandler(async () => {
    return await prisma.myModel.findMany({
        include: publicModelInclude,
    })
})
