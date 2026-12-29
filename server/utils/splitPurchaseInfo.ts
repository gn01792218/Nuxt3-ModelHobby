import type { Prisma } from '@prisma/client'
import { isValidSplit } from '~/utils/modelStatus'
import { purchaseInfoDetailsInclude } from '@/server/utils/purchaseInfoDetails'

// 拆分購買紀錄：從原紀錄扣掉 amount，複製其他欄位（含對應的完成資訊 finishInfoId、追加金額）建立一筆新狀態的紀錄；需在 transaction 內呼叫
// 追加金額以每件計，兩筆紀錄都保留同樣的追加金額，單件成本不變；賣出手續費是整筆總額，不複製，留在原紀錄（避免重複計算）
// expected：呼叫端先前讀到的數量與狀態，紀錄已被改過就回 409（例如賣出時依舊資料決定要拆分）
export async function splitPurchaseInfo(tx: Prisma.TransactionClient, id: number, amount: number, status: number, expected?: { amount: number, status: number }) {
    const changed = () => createError({ statusCode: 409, message: '購買紀錄數量已變更，請重新整理後再試' })
    const origin = await tx.purchaseInfo.findUnique({ where: { id }, include: purchaseInfoDetailsInclude })
    if (!origin) throw createError({ statusCode: 404, message: '找不到這筆購買紀錄' })
    if (expected && (origin.amount !== expected.amount || origin.status !== expected.status)) throw changed()
    if (!isValidSplit(origin, amount, status)) throw createError({ statusCode: 400, message: '拆出數量或新狀態不正確' })

    //用條件式扣減避免同時拆分互相覆蓋：數量與狀態仍是剛讀到的值才扣（isValidSplit 已確認剩餘數量大於拆出數量）
    const { count } = await tx.purchaseInfo.updateMany({
        where: { id, amount: origin.amount, status: origin.status },
        data: { amount: { decrement: amount } }
    })
    if (count === 0) throw changed()

    const { id: _id, extraCosts, sellingFees: _sellingFees, ...originData } = origin
    const created = await tx.purchaseInfo.create({
        data: {
            ...originData,
            amount,
            status,
            extraCosts: { create: extraCosts.map(({ id: _costId, purchaseInfoId: _purchaseInfoId, ...cost }) => cost) },
        },
        include: purchaseInfoDetailsInclude,
    })
    const updatedOrigin = await tx.purchaseInfo.findUniqueOrThrow({ where: { id }, include: purchaseInfoDetailsInclude })
    return { origin: updatedOrigin, created }
}
