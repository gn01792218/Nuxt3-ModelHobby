import { prisma } from '@/server/utils/prisma'
import { assertReservationKept, syncListingQuantity } from '@/server/utils/shopListing'
import { purchaseInfoDetailsInclude, replacePurchaseInfoExtraCosts, replacePurchaseInfoSellingFees } from '@/server/utils/purchaseInfoDetails'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parsePurchaseInfoInput } from '~/utils/modelInput'

// 修改購買紀錄（這裡的 Id 是購買紀錄 id）：只接受白名單欄位，所屬模型與對應的完成資訊不能從這裡改
// 有帶追加金額、賣出手續費時整份取代；已上架的購買紀錄改件數或狀態時：不能動到訂單保留中的件數，件數減少時商品數量跟著調降
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.Id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    const { extraCosts, sellingFees, ...data } = requireValidInput(parsePurchaseInfoInput(await readBody(event), { partial: true }))
    const notFound = () => createError({ statusCode: 404, message: '找不到這筆購買紀錄' })

    return await prisma.$transaction(async (tx) => {
        const current = await tx.purchaseInfo.findUnique({ where: { id }, select: { amount: true, status: true } })
        if (!current) throw notFound()
        if (data.amount !== undefined || data.status !== undefined) {
            const next = { amount: data.amount ?? current.amount, status: data.status ?? current.status }
            await assertReservationKept(tx, id, next)
            //件數與狀態仍是剛讀到的值才寫入，避免與下單、賣出同時進行時互相覆蓋
            const { count } = await tx.purchaseInfo.updateMany({ where: { id, amount: current.amount, status: current.status }, data })
            if (!count) throw createError({ statusCode: 409, message: '購買紀錄剛被修改過，請重新整理後再試' })
            await syncListingQuantity(tx, id, next.amount)
        }
        else if (Object.keys(data).length) {
            await tx.purchaseInfo.update({ where: { id }, data })
        }
        if (extraCosts) await replacePurchaseInfoExtraCosts(tx, id, extraCosts)
        if (sellingFees) await replacePurchaseInfoSellingFees(tx, id, sellingFees)
        return await tx.purchaseInfo.findUniqueOrThrow({ where: { id }, include: purchaseInfoDetailsInclude })
    }, { timeout: 15000 }).catch(error => rethrowNotFound(error, '找不到這筆購買紀錄'))
})
