import { PriceRuleMode, type PriceRule } from "~/types/shop"

// 售價規則：基準價 × 倍率或 + 固定金額，四捨五入到整數（批次上架以購買單價為基準、蝦皮售價以本站售價為基準）
// 沒有基準價、規則數值不合法或算出來不是正數時回傳 null，由呼叫端決定退回方式
export function applyPriceRule(basePrice: number | null | undefined, rule: PriceRule): number | null {
  if (typeof basePrice !== 'number' || !Number.isFinite(basePrice) || basePrice <= 0) return null
  if (!Number.isFinite(rule.value)) return null
  if (rule.mode === PriceRuleMode.倍率 && rule.value <= 0) return null
  const price = Math.round(rule.mode === PriceRuleMode.倍率 ? basePrice * rule.value : basePrice + rule.value)
  return price > 0 ? price : null
}
