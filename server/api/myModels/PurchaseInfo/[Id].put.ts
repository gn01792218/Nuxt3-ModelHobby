import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parsePurchaseInfoInput } from '~/utils/modelInput'

// 修改購買紀錄（這裡的 Id 是購買紀錄 id）：只接受白名單欄位，所屬模型與對應的完成資訊不能從這裡改
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.Id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    const data = requireValidInput(parsePurchaseInfoInput(await readBody(event), { partial: true }))

    return await prisma.purchaseInfo.update({ where: { id }, data })
        .catch(error => rethrowNotFound(error, '找不到這筆購買紀錄'))
})
