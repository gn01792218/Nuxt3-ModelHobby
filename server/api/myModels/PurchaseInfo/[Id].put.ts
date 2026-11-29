import { prisma } from '@/server/utils/prisma'
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const { Id } = event.context.params as any
    const body = normalizePurchaseInfoDates(await readBody(event))

    const myModelPurchaseInfo =await prisma.purchaseInfo.update({
        where:{
            id:parseInt(Id)
        },
        data:body
    })
    return myModelPurchaseInfo
})