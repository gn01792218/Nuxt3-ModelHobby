import { prisma } from '@/server/utils/prisma'
import { isValidSplit } from '~/utils/modelStatus'
// 拆分購買紀錄：從原紀錄扣掉 amount，複製其他欄位建立一筆新狀態的紀錄
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parseInt((event.context.params as any).Id)
    const body = await readBody(event)
    const amount = Number(body.amount)
    const status = Number(body.status)

    return await prisma.$transaction(async (tx)=>{
        const origin = await tx.purchaseInfo.findUnique({ where:{ id } })
        if (!origin) throw createError({ statusCode: 404, statusMessage: 'PurchaseInfo not found' })
        if (!isValidSplit(origin, amount, status)) throw createError({ statusCode: 400, statusMessage: 'Invalid split amount or status' })

        //用條件式扣減避免同時拆分互相覆蓋：只有剩餘數量仍大於拆出數量時才扣
        const { count } = await tx.purchaseInfo.updateMany({
            where:{ id, amount:{ gt: amount } },
            data:{ amount:{ decrement: amount } }
        })
        if (count === 0) throw createError({ statusCode: 409, statusMessage: 'PurchaseInfo amount changed, please retry' })

        const { id: _id, ...originData } = origin
        const created = await tx.purchaseInfo.create({
            data:{ ...originData, amount, status }
        })
        const updatedOrigin = await tx.purchaseInfo.findUniqueOrThrow({ where:{ id } })
        return { origin: updatedOrigin, created }
    })
})
