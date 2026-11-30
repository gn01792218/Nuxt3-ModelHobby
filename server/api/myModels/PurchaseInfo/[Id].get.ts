import { prisma } from '@/server/utils/prisma'
export default defineEventHandler(async (event)=>{
    //回傳完整購買紀錄（含進價），限站長
    await requireOwner(event)
    const { Id } = event.context.params as any

    const modelPurchaseInfos =await prisma.purchaseInfo.findMany({
        where:{
            modelId:parseInt(Id)
        }
    })
        return modelPurchaseInfos
})