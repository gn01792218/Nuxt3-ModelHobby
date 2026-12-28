import { prisma } from '@/server/utils/prisma'
import { purchaseInfoExtraCostsInclude } from '@/server/utils/purchaseInfoExtraCost'

export default defineEventHandler(async (event)=>{
    //回傳完整購買紀錄（含進價），限站長
    await requireOwner(event)
    const { userId } = event.context.params as any
    return await prisma.myModel.findMany({
        where:{
            userId
        },
        include:{
            size:true,
            finish_infos:true,
            purchase_infos: { include: purchaseInfoExtraCostsInclude },
        }
    })
})
