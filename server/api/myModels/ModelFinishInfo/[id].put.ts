import { prisma } from '@/server/utils/prisma'
import { assertCreatorExists } from '@/server/utils/creator'
import { assertPurchaseInfosLinkable, parseFinishInfoBody, syncFinishInfoPurchaseInfos } from '@/server/utils/finishInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 修改完成資訊（這裡的 id 是完成資訊 id），同時設定對應的購買紀錄；所屬模型不可更改
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    const finishInfo = id ? await prisma.modelFinishInfo.findUnique({ where: { id }, select: { modelId: true } }) : null
    if (!id || !finishInfo) throw createError({ statusCode: 404, message: '找不到這筆完成資訊' })

    const { data, purchaseInfoIds } = parseFinishInfoBody(await readBody(event))
    await assertCreatorExists(data.creatorId)
    await assertPurchaseInfosLinkable(finishInfo.modelId, purchaseInfoIds)

    return await prisma.$transaction(async (tx) => {
        const updated = await tx.modelFinishInfo.update({ where: { id }, data })
        await syncFinishInfoPurchaseInfos(tx, id, purchaseInfoIds)
        return updated
    })
})
