import type { SiteSettings } from './siteSetting'
import type { StoreCreditReason } from '~/types/storeCredit'

// 金錢加購洞洞樂：結帳時每加購 1 次付 price 元，確認入帳後拿回同額購物金＋1 次戳洞機會（付出的錢全額換成購物金，不是花錢買抽獎機會）
export const POKE_BUY_DEFAULT_PRICE = 30
export const POKE_BUY_PRICE_MAX = 10_000
export const POKE_BUY_MAX_PER_ORDER_DEFAULT = 3
export const POKE_BUY_MAX_PER_ORDER_MAX = 20
export const STORE_CREDIT_PAGE_PATH = '/User/Coupons' //優惠券與購物金頁
export const STORE_CREDIT_LOG_LIMIT = 50 //我的購物金頁最多列幾筆異動

export const STORE_CREDIT_REASON_LABELS: Record<StoreCreditReason, string> = {
  'poke-buy': '洞洞樂加購回饋',
  'refund': '退款收回加購回饋',
  'order-use': '訂單折抵',
  'order-release': '訂單取消／退款退回',
}

export type PokeBuyOffer = { price: number, maxPerOrder: number }

// 結帳頁能不能加購：洞洞樂開放而且站長打開金錢加購才有；回傳每次價格與每筆上限（結帳資料 API 依最新設定算好帶給結帳頁）
export function getPokeBuyOffer(settings: Pick<SiteSettings, 'pokeGameEnabled' | 'pokeBuyEnabled' | 'pokeBuyPrice' | 'pokeBuyMaxPerOrder'>): PokeBuyOffer | null {
  if (!settings.pokeGameEnabled || !settings.pokeBuyEnabled) return null
  return { price: settings.pokeBuyPrice, maxPerOrder: settings.pokeBuyMaxPerOrder }
}

// 購物金折抵：只折商品金額（扣掉優惠後），不折運費與加購金額，付款後至少留 minPayable 元（0 元訂單無法走匯款流程）
// 餘額是負數時不能用；結果一定是 0 以上的整數
export function calculateCreditUse(options: { balance: number, goodsPayable: number, totalBeforeCredit: number, minPayable: number }): number {
  const { balance, goodsPayable, totalBeforeCredit, minPayable } = options
  return Math.max(0, Math.min(Math.floor(balance), goodsPayable, totalBeforeCredit - minPayable))
}

// 結帳頁提示「還差 N 元才滿額送下一次，加購 price 元就能直接多戳 1 次」：差額比加購價格多才提示（差得不多時補商品比較划算）
export function getPokeBuySuggestion(amount: number, spendPerChance: number | null, price: number): number | null {
  if (!spendPerChance || spendPerChance <= 0) return null
  const toNext = spendPerChance - (Math.max(0, amount) % spendPerChance)
  return toNext > price ? toNext : null
}
