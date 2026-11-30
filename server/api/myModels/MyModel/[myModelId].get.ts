import { prisma } from '@/server/utils/prisma'
export default defineEventHandler(async (event)=>{
    //回傳完整購買紀錄（含進價），限站長
    await requireOwner(event)
    const { myModelId } = event.context.params as any

    const myModel =await prisma.myModel.findUnique({
        where:{
            id:parseInt(myModelId)
        },
        include:{
            size:true,
            finish_infos:true,
            purchase_infos:true,
        }
    })
    return myModel
})
