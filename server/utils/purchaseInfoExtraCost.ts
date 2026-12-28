import type { Prisma } from '@prisma/client'
import type { ExtraCostInput, PurchaseInfoInput } from '~/utils/modelInput'

// 回傳購買紀錄給站長時一律帶追加金額：前端用回傳的購買紀錄整筆取代本地資料，少帶會讓畫面上的追加金額消失、成本算錯
export const purchaseInfoExtraCostsInclude = { extraCosts: { orderBy: { id: 'asc' } } } as const satisfies Prisma.PurchaseInfoInclude

// 新增購買紀錄的資料：追加金額轉成巢狀建立，與購買紀錄在同一次寫入完成
export function toPurchaseInfoCreateData(input: PurchaseInfoInput) {
    const { extraCosts, ...data } = input
    return extraCosts?.length ? { ...data, extraCosts: { create: extraCosts } } : data
}

// 以新清單整份取代某筆購買紀錄的追加金額；需在 transaction 內呼叫
export async function replacePurchaseInfoExtraCosts(tx: Prisma.TransactionClient, purchaseInfoId: number, extraCosts: ExtraCostInput[]) {
    await tx.purchaseInfoExtraCost.deleteMany({ where: { purchaseInfoId } })
    if (extraCosts.length) await tx.purchaseInfoExtraCost.createMany({ data: extraCosts.map(cost => ({ ...cost, purchaseInfoId })) })
}
