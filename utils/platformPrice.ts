import { PriceRuleMode, SalesPlatform, type Listing, type PlatformPrice, type PlatformPriceRules, type PriceRule } from "~/types/shop"
import { applyPriceRule } from "./priceRule"

// 外部平台的顯示名稱
export const SALES_PLATFORM_LABELS: Record<SalesPlatform, string> = {
  [SalesPlatform.蝦皮]: '蝦皮',
}

// 每個平台對應的商品欄位：enabled 為「同時掛該平台」、price 為手填售價（null 代表依加價規則計算）
// 新增平台時：Listing 加這兩個欄位、這裡加一行、平台的匯出設定加加價規則，計算與前台比價不用改
export const PLATFORM_LISTING_FIELDS = {
  [SalesPlatform.蝦皮]: { enabled: 'alsoOnShopee', price: 'shopeePrice' },
} as const satisfies Record<SalesPlatform, { enabled: keyof Listing, price: keyof Listing }>

type PlatformField = (typeof PLATFORM_LISTING_FIELDS)[SalesPlatform]
type PlatformPriceSource = Pick<Listing, 'price' | PlatformField['price']>
type PlatformCompareSource = PlatformPriceSource & Pick<Listing, PlatformField['enabled']>

// 加價規則的倍率上下限：外部平台售價不低於本站售價，也避免手誤填成過大的倍率
export const PLATFORM_PRICE_RULE_MULTIPLY_MIN = 1
export const PLATFORM_PRICE_RULE_MULTIPLY_MAX = 10
// 外部平台售價上限（蝦皮批次上架範本的限制，其他平台沿用同一個上限）
export const PLATFORM_PRICE_MAX = 499999

// 實際的外部平台售價（匯出 Excel、上架管理、前台比價共用）：手填的優先，沒填依加價規則從本站售價計算，沒有規則就與本站售價相同
export function getPlatformPrice(listing: PlatformPriceSource, platform: SalesPlatform, rule: PriceRule | null | undefined): number {
  const manual = listing[PLATFORM_LISTING_FIELDS[platform].price]
  if (typeof manual === 'number') return manual
  return (rule && applyPriceRule(listing.price, rule)) ?? listing.price
}

// 外部平台售價是否來自加價規則（沒手填且有規則），上架管理用來標示「依規則」
export function isPlatformPriceFromRule(listing: PlatformPriceSource, platform: SalesPlatform, rule: PriceRule | null | undefined): boolean {
  return typeof listing[PLATFORM_LISTING_FIELDS[platform].price] !== 'number' && !!rule
}

// 前台比價用：有同時掛該平台且售價高於本站的外部平台售價，高到低排序
export function getPlatformComparePrices(listing: PlatformCompareSource, rules: PlatformPriceRules): PlatformPrice[] {
  return Object.values(SalesPlatform)
    .filter(platform => listing[PLATFORM_LISTING_FIELDS[platform].enabled])
    .map(platform => ({ platform, price: getPlatformPrice(listing, platform, rules[platform]) }))
    .filter(item => item.price > listing.price)
    .sort((a, b) => b.price - a.price)
}

// 在本站買比外部平台省多少：以售價最高的平台計算金額與百分比（百分比無條件捨去，避免誇大）；沒有比價時回傳 null
export function getPlatformSaving(price: number, platformPrices: PlatformPrice[] | undefined): (PlatformPrice & { label: string, amount: number, percent: number }) | null {
  const top = platformPrices?.reduce<PlatformPrice | null>((max, item) => (!max || item.price > max.price ? item : max), null)
  if (!top || top.price <= price) return null
  const amount = top.price - price
  return { ...top, label: SALES_PLATFORM_LABELS[top.platform], amount, percent: Math.floor(amount / top.price * 100) }
}

// 從設定（DB 欄位、request body）取出加價規則：mode 不是倍率或加固定金額、數值不是有限數字時視為不加價
export function normalizePlatformPriceRule(mode: unknown, value: unknown): PriceRule | null {
  if (mode !== PriceRuleMode.倍率 && mode !== PriceRuleMode.加固定金額) return null
  const numberValue = typeof value === 'string' && value.trim() === '' ? Number.NaN : Number(value)
  if (!Number.isFinite(numberValue)) return null
  return { mode, value: numberValue }
}

// 加價規則的檢查（null 代表不加價，合法）：倍率 1～10、固定金額為正整數且不超過售價上限
export function validatePlatformPriceRule(rule: PriceRule | null): string | null {
  if (!rule) return null
  if (rule.mode === PriceRuleMode.倍率) {
    return rule.value >= PLATFORM_PRICE_RULE_MULTIPLY_MIN && rule.value <= PLATFORM_PRICE_RULE_MULTIPLY_MAX
      ? null
      : `倍率需介於 ${PLATFORM_PRICE_RULE_MULTIPLY_MIN}～${PLATFORM_PRICE_RULE_MULTIPLY_MAX}`
  }
  return Number.isInteger(rule.value) && rule.value > 0 && rule.value <= PLATFORM_PRICE_MAX
    ? null
    : `固定金額需為 1～${PLATFORM_PRICE_MAX.toLocaleString('en-US')} 的整數`
}

// 商品手填的外部平台售價檢查：留空（null）代表依規則計算；有填時需為範圍內的正整數
export function validatePlatformPriceInput(price: number | null | undefined, platform: SalesPlatform): string | null {
  if (price === null || price === undefined) return null
  if (!Number.isInteger(price) || price <= 0 || price > PLATFORM_PRICE_MAX) {
    return `${SALES_PLATFORM_LABELS[platform]}售價需為 1～${PLATFORM_PRICE_MAX.toLocaleString('en-US')} 的整數（留空依加價規則計算）`
  }
  return null
}

// 表單輸入（空字串、數字、數字字串）轉成外部平台售價：空白代表依規則計算（null），其餘交給 validatePlatformPriceInput 檢查
export function parsePlatformPriceInput(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' && value.trim() === '') return null
  return Number(value)
}

// 加價規則的說明文字（設定彈窗、上架表單提示共用）
export function describePriceRule(rule: PriceRule | null | undefined): string {
  if (!rule) return '不加價（與本站售價相同）'
  return rule.mode === PriceRuleMode.倍率 ? `本站售價 × ${rule.value}` : `本站售價 + ${rule.value.toLocaleString('en-US')} 元`
}
