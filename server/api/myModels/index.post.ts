import { prisma } from '@/server/utils/prisma'

// 狀態記在購買資訊上，模型與第一筆購買資訊必須一起建立；購買資訊寫入失敗時模型也不會被建立
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const { purchase_info, ...model } = await readBody(event)
    if (!purchase_info) throw createError({ statusCode: 400, statusMessage: 'Missing purchase_info' })

    const myModel =await prisma.myModel.create({
        data:{
            ...model,
            purchase_infos: {
                create: normalizePurchaseInfoDates(purchase_info)
            }
        }
    })
    return myModel
})
