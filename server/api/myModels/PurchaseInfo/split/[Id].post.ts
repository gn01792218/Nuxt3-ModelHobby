import { prisma } from '@/server/utils/prisma'
import { splitPurchaseInfo } from '@/server/utils/splitPurchaseInfo'
import { assertReservationKept, syncListingQuantity } from '@/server/utils/shopListing'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 拆分購買紀錄：從原紀錄扣掉 amount，複製其他欄位（含對應的完成資訊）建立一筆新狀態的紀錄
// 原紀錄已上架時：拆分後剩下的件數不能低於訂單保留中的件數，商品數量跟著調降到不超過剩下的件數
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.Id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    const body = await readBody(event)
    const amount = Number(body?.amount)
    const status = Number(body?.status)

    return await prisma.$transaction(async (tx) => {
        const origin = await tx.purchaseInfo.findUnique({ where: { id }, select: { amount: true, status: true } })
        if (!origin) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
        if (Number.isInteger(amount)) await assertReservationKept(tx, id, { amount: origin.amount - amount, status: origin.status })
        const result = await splitPurchaseInfo(tx, id, amount, status, origin)
        await syncListingQuantity(tx, id, result.origin.amount)
        return result
    }, { timeout: 15000 })
})
