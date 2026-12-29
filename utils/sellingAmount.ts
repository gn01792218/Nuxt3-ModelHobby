import type { PurchaseInfo } from '~/types/purchaseInfo'

// 金額可能有小數（外幣），加減後取到小數兩位，避免浮點誤差（例如 0.1 + 0.2）
function roundCents(value: number) {
  return Math.round(value * 100) / 100
}

// 整筆賣出的金額（原幣、不換算）：賣出總額 = 賣出單價 × 件數，手續費是整筆合計，實收 = 賣出總額 − 手續費
export function getSellingAmounts(source: Pick<PurchaseInfo, 'sellingPrice' | 'sellingFees'>, quantity: number) {
  const gross = roundCents((Number(source.sellingPrice) || 0) * quantity)
  const fee = roundCents((source.sellingFees ?? []).reduce((total, item) => total + (Number(item.price) || 0), 0))
  return { gross, fee, net: roundCents(gross - fee) }
}
