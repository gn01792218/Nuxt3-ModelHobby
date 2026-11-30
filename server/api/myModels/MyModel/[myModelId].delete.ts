import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 模型底下有商品（不論商品狀態）時不能直接刪除，需先到上架管理刪除商品，避免資料庫 cascade 繞過商品刪除流程
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.myModelId)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個模型' })

    const listingCount = await prisma.listing.count({ where: { modelId: id } })
    if (listingCount > 0) throw createError({ statusCode: 409, message: `這個模型還有 ${listingCount} 個商品，請先到上架管理刪除商品` })

    const myModel = await prisma.myModel.findUnique({ where: { id } })
    if (!myModel) throw createError({ statusCode: 404, message: '找不到這個模型' })
    return await prisma.myModel.delete({ where: { id } })
})
