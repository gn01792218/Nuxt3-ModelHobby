type MergeableExtraCost = { name: string, price: number, currency: string, exchangeRate: number | null, date: Date | string | null }
type MergeablePurchaseInfo = { note: string | null, extraCosts: MergeableExtraCost[] }

const costKey = (cost: MergeableExtraCost) =>
  JSON.stringify([cost.name, cost.price, cost.currency, cost.exchangeRate ?? null, cost.date ? new Date(cost.date).getTime() : null])

// 退款時能否把拆出的購買紀錄併回原紀錄：併回會刪掉拆出的那筆，兩筆的追加金額與備註要完全相同（不計順序）才不會遺失資料
export function canMergePurchaseInfos(source: MergeablePurchaseInfo, sold: MergeablePurchaseInfo) {
  if ((source.note ?? null) !== (sold.note ?? null)) return false
  if (source.extraCosts.length !== sold.extraCosts.length) return false
  const sourceKeys = source.extraCosts.map(costKey).sort()
  const soldKeys = sold.extraCosts.map(costKey).sort()
  return sourceKeys.every((key, index) => key === soldKeys[index])
}
