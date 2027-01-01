import { prisma } from '@/server/utils/prisma'
import { ownerModelInclude } from '@/server/utils/myModel'
import { withFavoriteCount } from '~/utils/publicModelList'

// 站長專用的完整模型列表（含進價、賣出價等購買紀錄欄位），給我的模型、賣場管理等後台畫面使用；收藏只回數量（與公開清單相同格式）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const models = await prisma.myModel.findMany({
        include: ownerModelInclude,
    })
    return models.map(withFavoriteCount)
})
