import { CVS_SHIPPING_METHODS, DEFAULT_SHIPPING_FEE_TABLE, ShippingMethod, type ShippingFeeTable } from "~/data/shop"
import type { ShippingFeeTier } from "~/types/shop"
import type { InputResult } from "./modelInput"

// 運費級距表的上限：每家超商最多幾個級距、運費與級距上限金額的最大值
export const SHIPPING_FEE_LIMITS = {
  maxTiers: 10,
  maxFee: 9999,
  maxAmount: 9_999_999,
}

// 依物流方式與商品總額算運費：面交免運，賣貨便每筆固定，超商依級距表整筆收一次；運費表一律傳入（前台取自公開 API、server 取自資料庫）
export function getShippingFee(method: ShippingMethod, itemsTotal: number, table: ShippingFeeTable): number {
  if (method === ShippingMethod.面交) return 0
  if (method === ShippingMethod.賣貨便) return table[ShippingMethod.賣貨便]
  const tiers: ShippingFeeTier[] = table[method]
  const tier = tiers.find(t => t.maxAmount === null || itemsTotal <= t.maxAmount)
  return tier?.fee ?? tiers[tiers.length - 1].fee
}

// 超商（交貨便／店到店）運費最低多少（購物車的「NT$ xx 起」），不含賣貨便的固定運費
export function getMinCvsShippingFee(table: ShippingFeeTable): number {
  return Math.min(...CVS_SHIPPING_METHODS.flatMap(method => table[method].map(tier => tier.fee)))
}

// 運費說明表格用：兩家超商的級距上限合併成一列一個區間（兩家級距不同時，區間會切得比較細）
export function getShippingFeeRows(table: ShippingFeeTable) {
  const bounds = [...new Set(CVS_SHIPPING_METHODS.flatMap(method => table[method].map(tier => tier.maxAmount)).filter((max): max is number => max !== null))]
    .sort((a, b) => a - b)
  const maxAmounts: (number | null)[] = [...bounds, null]
  return maxAmounts.map((maxAmount, index) => {
    const prevMax = index === 0 ? null : bounds[index - 1]
    //區間內任何金額的運費都一樣，取區間內的一個金額來查
    const sample = maxAmount ?? (prevMax ?? 0) + 1
    return {
      label: formatTierLabel(prevMax, maxAmount),
      sevenEleven: getShippingFee(ShippingMethod.SEVEN_ELEVEN, sample, table),
      family: getShippingFee(ShippingMethod.全家, sample, table),
    }
  })
}

function formatTierLabel(prevMax: number | null, maxAmount: number | null): string {
  if (prevMax === null && maxAmount !== null) return `${maxAmount.toLocaleString('en-US')} 元以下`
  if (maxAmount === null) return prevMax === null ? '不限金額' : `${(prevMax + 1).toLocaleString('en-US')} 元以上`
  return `${(prevMax! + 1).toLocaleString('en-US')} ~ ${maxAmount.toLocaleString('en-US')} 元`
}

// 檢查並整理站長送出（或資料庫存的）運費表：超商每家 1～maxTiers 個級距，最後一級不設上限（以上不限），其餘上限為正整數且由小到大；運費（含賣貨便）為 0～maxFee 的整數
export function parseShippingFeeTable(raw: unknown): InputResult<ShippingFeeTable> {
  if (!raw || typeof raw !== 'object') return { error: '運費表格式不正確' }
  const source = raw as Record<string, unknown>
  const table = {} as ShippingFeeTable
  for (const method of CVS_SHIPPING_METHODS) {
    const result = parseTiers(source[method], method)
    if (result.error !== undefined) return result
    table[method] = result.data
  }
  const myshipFee = source[ShippingMethod.賣貨便]
  if (!isValidFee(myshipFee)) return { error: `7-11 賣貨便的運費要是 0～${SHIPPING_FEE_LIMITS.maxFee} 的整數` }
  table[ShippingMethod.賣貨便] = myshipFee
  return { data: table }
}

// 讀資料庫存的運費表：新增賣貨便之前存的資料沒有賣貨便運費，補上預設值再檢查，不讓已設定的超商級距整份失效
export function parseStoredShippingFeeTable(raw: unknown): InputResult<ShippingFeeTable> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return parseShippingFeeTable(raw)
  return parseShippingFeeTable({ [ShippingMethod.賣貨便]: DEFAULT_SHIPPING_FEE_TABLE[ShippingMethod.賣貨便], ...raw })
}

function isValidFee(fee: unknown): fee is number {
  return Number.isInteger(fee) && (fee as number) >= 0 && (fee as number) <= SHIPPING_FEE_LIMITS.maxFee
}

function parseTiers(raw: unknown, method: ShippingMethod): InputResult<ShippingFeeTier[]> {
  const { maxTiers, maxFee, maxAmount: amountLimit } = SHIPPING_FEE_LIMITS
  if (!Array.isArray(raw) || !raw.length) return { error: `${method} 至少要有一個運費級距` }
  if (raw.length > maxTiers) return { error: `${method} 最多 ${maxTiers} 個運費級距` }
  const tiers: ShippingFeeTier[] = []
  for (const [index, item] of raw.entries()) {
    const row = `${method} 第 ${index + 1} 級`
    const isLast = index === raw.length - 1
    const fee = (item as Partial<ShippingFeeTier> | null)?.fee
    const maxAmount = (item as Partial<ShippingFeeTier> | null)?.maxAmount ?? null
    if (!isValidFee(fee)) return { error: `${row}的運費要是 0～${maxFee} 的整數` }
    if (isLast) {
      tiers.push({ maxAmount: null, fee: fee as number })
      continue
    }
    if (!Number.isInteger(maxAmount) || (maxAmount as number) < 1 || (maxAmount as number) > amountLimit) {
      return { error: `${row}的商品總額上限要是 1～${amountLimit.toLocaleString('en-US')} 的整數` }
    }
    const prev = tiers[index - 1]?.maxAmount
    if (prev !== undefined && prev !== null && (maxAmount as number) <= prev) return { error: `${row}的商品總額上限要大於上一級` }
    tiers.push({ maxAmount: maxAmount as number, fee: fee as number })
  }
  return { data: tiers }
}
