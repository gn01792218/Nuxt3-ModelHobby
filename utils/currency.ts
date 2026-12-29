import { Currency } from '~/types/model'

// 幣種下拉選單的選項（購買紀錄、追加金額、賣出表單共用）
export const CURRENCY_OPTIONS = [
  { value: Currency.TW, label: '台幣' },
  { value: Currency.RMB, label: '人民幣' },
]

// 依幣種顯示原始金額（例如「NT$ 1,000」「人民幣 250」），不換算
export function formatCurrencyPrice(price: number, currency: Currency) {
  return `${currency === Currency.TW ? 'NT$' : '人民幣'} ${price.toLocaleString('en-US')}`
}

// 可能有小數的金額四捨五入後加千分位，例如「1,350」（不帶幣別，用在算式等已知是台幣的地方）
export function formatRoundedAmount(value: number) {
  return Math.round(value).toLocaleString('en-US')
}

// 換算後的台幣金額（可能有小數，例如成本）四捨五入顯示，例如「NT$ 1,350」
export function formatRoundedTWD(value: number) {
  return `NT$ ${formatRoundedAmount(value)}`
}

// 部分佔總額的百分比，四捨五入到小數一位、尾數 0 省略，例如「5.5%」「10%」；總額不是正數時算不出比例，回傳 null
export function formatShareOfTotal(part: number, total: number): string | null {
  if (!(total > 0)) return null
  return `${Math.round(part / total * 1000) / 10}%`
}
