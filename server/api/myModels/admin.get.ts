import { prisma } from '@/server/utils/prisma'
import { ownerModelInclude } from '@/server/utils/myModel'

// 站長專用的完整模型列表（含進價、賣出價等購買紀錄欄位），給我的模型、上架管理等後台畫面使用
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    return await prisma.myModel.findMany({
        include: ownerModelInclude,
    })
})
