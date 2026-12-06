import { prisma } from '@/server/utils/prisma'
import { splitPurchaseInfo } from '@/server/utils/splitPurchaseInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 拆分購買紀錄：從原紀錄扣掉 amount，複製其他欄位（含對應的完成資訊）建立一筆新狀態的紀錄
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.Id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    const body = await readBody(event)
    const amount = Number(body?.amount)
    const status = Number(body?.status)

    return await prisma.$transaction((tx)=> splitPurchaseInfo(tx, id, amount, status))
})
