import { prisma } from '@/server/utils/prisma'
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const { Id } = event.context.params as any //這個id要帶ModelId
    const body = normalizePurchaseInfoDates(await readBody(event))

    const myModelPurchaseInfo =await prisma.purchaseInfo.create({
        data:{
            ...body,
            modelId:parseInt(Id)
        }
    })
    return myModelPurchaseInfo
})