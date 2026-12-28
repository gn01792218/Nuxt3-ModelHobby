import { purchaseInfoExtraCostsInclude } from '@/server/utils/purchaseInfoExtraCost'
import { prisma } from '@/server/utils/prisma'

export default defineEventHandler(async (event)=>{
    //回傳完整購買紀錄（含進價），限站長
    await requireOwner(event)
    return await prisma.purchaseInfo.findMany({ include: purchaseInfoExtraCostsInclude })
})
