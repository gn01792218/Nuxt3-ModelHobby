import type { InputResult } from './modelInput'
import type { CoinReason } from '~/types/coin'

// 模幣：1 模幣 = 1 元、不過期、不能用錢買（付錢換點數會變成禮券／儲值，也會讓洞洞樂變成付費抽獎），只能靠回饋、優惠券與站長發放取得
// 前端與 server 共用的常數與計算；流程見 docs/coin.md

export const COIN_NAME = '模幣'
export const COIN_DEFAULT_IMAGE = '/coin.svg' //站長沒上傳模幣圖示時用的預設圖
export const COIN_PAGE_PATH = '/User/Coupons' //優惠券與模幣頁
export const COIN_LOG_LIMIT = 50 //我的模幣最多列幾筆異動
export const COIN_REWARD_PERCENT_DEFAULT = 1
export const COIN_REWARD_PERCENT_MAX = 50
export const COIN_REWARD_PERCENT_DECIMALS = 2 //全站回饋比例最多小數幾位
export const COIN_MAX_USE_PERCENT_DEFAULT = 30
export const COIN_AMOUNT_MAX = 100_000 //單品回饋、優惠券贈送、套件兌換價、站長一次調整的上限
export const COIN_NOTE_MAX_LENGTH = 50 //站長手動調整的原因

export const COIN_REASON_LABELS: Record<CoinReason, string> = {
  'order-reward': '訂單完成回饋',
  'coupon-reward': '優惠券加碼回饋',
  'coupon-redeem': '優惠券贈送',
  'order-use': '訂單折抵',
  'order-release': '訂單取消／退款退回',
  'kit-redeem': '兌換數位套件',
  'kit-revoke': '站長收回套件退回',
  'admin': '站長調整',
}

export function formatCoins(value: number): string {
  return `${value.toLocaleString('en-US')} ${COIN_NAME}`
}

// 實際套用的全站回饋比例：全站回饋關閉時是 0（只停依比例的回饋，商品另外設定的固定枚數照送）
export function getEffectiveCoinRewardPercent(settings: { coinRewardEnabled: boolean, coinRewardPercent: number }): number {
  return settings.coinRewardEnabled ? settings.coinRewardPercent : 0
}

// 金額乘上回饋比例後無條件捨去：比例可到小數 2 位，先換成萬分之幾的整數再算，避免浮點誤差（例如 10000 × 0.57% 算成 56.99）
export function applyCoinRewardPercent(amount: number, rewardPercent: number): number {
  const basisPoints = Math.round(rewardPercent * 100)
  return Math.max(0, Math.floor(Math.round(amount * basisPoints * 100) / 1_000_000))
}

// 比例的顯示文字：最多小數 2 位，不補多餘的 0（例如 1%、0.1%、0.25%）
export function formatCoinRewardPercent(rewardPercent: number): string {
  return `${Number(rewardPercent.toFixed(COIN_REWARD_PERCENT_DECIMALS))}%`
}

// 一件商品回饋幾枚：商品有另外設定就用固定枚數（0 代表不回饋），否則依全站比例以售價計算（無條件捨去）；商品卡片、商品頁顯示用
// rewardPercent 傳實際套用的比例（getEffectiveCoinRewardPercent）
export function getListingCoinReward(price: number, coinReward: number | null | undefined, rewardPercent: number): number {
  if (coinReward !== null && coinReward !== undefined) return Math.max(0, coinReward)
  return applyCoinRewardPercent(price, rewardPercent)
}

// 這筆訂單完成後回饋幾枚：有固定枚數的商品照件數送；其餘商品依全站比例，以實付商品金額計算
// 實付 = 這一列金額（已扣加購少收）− 分攤的優惠折抵 − 依比例分攤的模幣折抵（用模幣折的部分不回饋，避免用模幣滾模幣）；不含運費，合計後無條件捨去
export function calculateOrderCoinReward(
  lines: { amount: number, discountShare: number, quantity: number, coinReward: number | null }[],
  coinUsed: number,
  rewardPercent: number,
): number {
  const paid = lines.map(line => Math.max(0, line.amount - line.discountShare))
  const paidTotal = paid.reduce((sum, amount) => sum + amount, 0)
  let fixed = 0
  let base = 0
  lines.forEach((line, index) => {
    if (line.coinReward !== null) fixed += Math.max(0, line.coinReward) * line.quantity
    else base += paid[index]
  })
  const coinShare = paidTotal > 0 ? Math.min(coinUsed, paidTotal) * base / paidTotal : 0
  return fixed + applyCoinRewardPercent(base - coinShare, rewardPercent)
}

// 模幣折抵：只折優惠後的商品金額，最多折 maxUsePercent%、不折運費，付款後至少留 minPayable 元（0 元訂單無法走匯款流程）；結果是 0 以上的整數
export function calculateCoinUse(options: { balance: number, goodsPayable: number, maxUsePercent: number, totalBeforeCoins: number, minPayable: number }): number {
  const { balance, goodsPayable, maxUsePercent, totalBeforeCoins, minPayable } = options
  const cap = Math.floor(Math.max(0, goodsPayable) * maxUsePercent / 100)
  return Math.max(0, Math.min(Math.floor(balance), cap, totalBeforeCoins - minPayable))
}

// 模幣枚數欄位（單品回饋、套件兌換價、優惠券贈送）：空值回傳 null
export function readCoinAmount(value: unknown, label: string, min = 0): InputResult<number | null> {
  if (value === null || value === undefined || value === '') return { data: null }
  const number = Number(value)
  if (!Number.isInteger(number) || number < min || number > COIN_AMOUNT_MAX) return { error: `${label}必須是 ${min}～${COIN_AMOUNT_MAX.toLocaleString('en-US')} 的整數` }
  return { data: number }
}

// 站長手動調整：delta 不能是 0，原因必填（會員在異動紀錄看得到）
export function parseCoinAdjustInput(body: unknown): InputResult<{ delta: number, note: string }> {
  const source = (body ?? {}) as Record<string, unknown>
  const delta = Number(source.delta)
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > COIN_AMOUNT_MAX) return { error: `調整枚數必須是 1～${COIN_AMOUNT_MAX.toLocaleString('en-US')} 的整數（扣除填負數）` }
  if (typeof source.note !== 'string') return { error: '請填寫調整原因' }
  const note = source.note.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
  if (!note) return { error: '請填寫調整原因' }
  if (Array.from(note).length > COIN_NOTE_MAX_LENGTH) return { error: `調整原因最多 ${COIN_NOTE_MAX_LENGTH} 字` }
  return { data: { delta, note } }
}
