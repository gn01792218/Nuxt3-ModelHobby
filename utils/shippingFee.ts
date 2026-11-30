import { SHIPPING_FEE_TABLE, ShippingMethod } from "~/data/shop"
import type { ShippingFeeTier } from "~/types/shop"

// 依物流方式與商品總額算運費：面交免運，超商依級距表整筆收一次
export function getShippingFee(method: ShippingMethod, itemsTotal: number, table = SHIPPING_FEE_TABLE): number {
  if (method === ShippingMethod.面交) return 0
  const tiers: ShippingFeeTier[] = table[method]
  const tier = tiers.find(t => t.maxAmount === null || itemsTotal <= t.maxAmount)
  return tier?.fee ?? tiers[tiers.length - 1].fee
}

// 運費說明表格用：把兩家超商的級距合併成一列一個區間（兩家級距上限需一致）
export function getShippingFeeRows(table = SHIPPING_FEE_TABLE) {
  const sevenTiers = table[ShippingMethod.SEVEN_ELEVEN]
  const familyTiers = table[ShippingMethod.全家]
  return sevenTiers.map((tier, index) => {
    const prevMax = index === 0 ? null : sevenTiers[index - 1].maxAmount
    return {
      label: formatTierLabel(prevMax, tier.maxAmount),
      sevenEleven: tier.fee,
      family: familyTiers[index]?.fee ?? null,
    }
  })
}

function formatTierLabel(prevMax: number | null, maxAmount: number | null): string {
  if (prevMax === null && maxAmount !== null) return `${maxAmount.toLocaleString('en-US')} 元以下`
  if (maxAmount === null) return `${((prevMax ?? 0) + 1).toLocaleString('en-US')} 元以上`
  return `${(prevMax! + 1).toLocaleString('en-US')} ~ ${maxAmount.toLocaleString('en-US')} 元`
}
