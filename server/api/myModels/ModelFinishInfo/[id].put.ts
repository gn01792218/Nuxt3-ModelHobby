import { prisma } from '@/server/utils/prisma'
import { assertPurchaseInfoLinkable, parseFinishInfoBody } from '@/server/utils/finishInfo'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 修改完成資訊（這裡的 id 是完成資訊 id）；所屬模型不可更改
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    const finishInfo = id ? await prisma.modelFinishInfo.findUnique({ where: { id }, select: { modelId: true } }) : null
    if (!id || !finishInfo) throw createError({ statusCode: 404, message: '找不到這筆完成資訊' })

    const data = parseFinishInfoBody(await readBody(event))
    await assertPurchaseInfoLinkable(finishInfo.modelId, data.purchaseInfoId, id)

    return await prisma.modelFinishInfo.update({
        where: { id },
        data,
    })
})
