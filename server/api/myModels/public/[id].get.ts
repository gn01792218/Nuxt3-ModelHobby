import { prisma } from '@/server/utils/prisma'
import { publicModelInclude } from '@/server/utils/myModel'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 單一模型的公開詳細資料（展示頁）：完成描述、過程照等不放進全站清單的欄位；購買紀錄只帶狀態與件數
export default defineEventHandler(async (event) => {
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個模型' })
    //查無資料（null）不會寫進快取，亂猜的 id 不會塞滿快取
    const model = await getCachedPublicData(`model:${id}`, () => prisma.myModel.findUnique({ where: { id }, include: publicModelInclude }))
    if (!model) throw createError({ statusCode: 404, message: '找不到這個模型' })
    return model
})
