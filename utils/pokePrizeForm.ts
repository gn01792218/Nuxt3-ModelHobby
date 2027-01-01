import type { AdminPokePrize, PokePrizeInput, PokePrizeType } from '~/types/pokeGame'
import { fromCouponPeriod, toCouponPeriod } from './coupon'

// 洞洞樂獎項表單（編輯盤面、最後一洞獎、開盤後加碼共用，components/Poke/PrizeFields.vue）：兌換期限跟優惠券期限同一套換算（選的日期存成隔天 00:00）

export interface PokePrizeForm {
  key: number
  id: number | null
  tier: string
  type: PokePrizeType
  name: string
  couponId: number | null
  kitSlug: string | null
  quantity: number | string | null
  redeemDate: Date | string | null
  redeemNote: string
  isGrand: boolean
  isBoost: boolean //開盤後加碼的（只用來標示，不送出）
}

let keySeed = 0
export function createPokePrizeForm(prize: Partial<AdminPokePrize> = {}): PokePrizeForm {
  return {
    key: ++keySeed,
    id: prize.id ?? null,
    tier: prize.tier ?? '',
    type: prize.type ?? 'physical',
    name: prize.name ?? '',
    couponId: prize.couponId ?? null,
    kitSlug: prize.kitSlug ?? null,
    quantity: prize.quantity ?? 1,
    redeemDate: fromCouponPeriod(null, prize.redeemBy ?? null).endDate,
    redeemNote: prize.redeemNote ?? '',
    isGrand: prize.isGrand ?? false,
    isBoost: prize.isBoost ?? false,
  }
}

// 數字欄位：空白是 null，其他轉成數字交給共用檢查（不是數字時給 NaN，檢查會擋下）
export function toPokeFormNumber(value: number | string | null): number | null {
  if (value === null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : NaN
}

// 送出用：數量轉數字、兌換日期換成期限（隔天 00:00），交給 parsePokeBoardInput／parsePokeBoostInput 檢查
export function toPokePrizePayload(form: PokePrizeForm): Omit<PokePrizeInput, 'quantity'> & { quantity: number | null } {
  return {
    tier: form.tier,
    type: form.type,
    name: form.name,
    couponId: form.couponId,
    kitSlug: form.kitSlug,
    quantity: toPokeFormNumber(form.quantity),
    redeemBy: toCouponPeriod(null, form.redeemDate).endsAt,
    redeemNote: form.redeemNote,
    isGrand: form.isGrand,
  }
}
