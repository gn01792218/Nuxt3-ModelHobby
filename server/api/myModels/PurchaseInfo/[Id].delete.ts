import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 已上架（有綁定商品，不論商品狀態）的購買紀錄不能直接刪除，需先到上架管理刪除商品，
// 讓刪除走商品的保留數量檢查與 R2 清檔流程，不靠資料庫 cascade 連帶刪除
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.Id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })

    const listing = await prisma.listing.findUnique({ where: { purchaseInfoId: id }, select: { id: true } })
    if (listing) throw createError({ statusCode: 409, message: '這筆購買紀錄已上架，請先到上架管理刪除商品' })

    const { count } = await prisma.purchaseInfo.deleteMany({ where: { id } })
    if (count === 0) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    return { id }
})
