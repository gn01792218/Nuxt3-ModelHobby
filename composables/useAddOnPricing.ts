import type { AddOnOffer } from "~/types/addOn"
import type { CartLine } from "~/utils/cart"
import { calculateAddOnPricing, type AddOnLinePricing } from "~/utils/addOn"

// 購物車頁、結帳頁共用：依購物車明細與進行中的加購活動算出每列的加購價（規則在 utils/addOn.ts，下單時 server 會再算一次）
// 活動載入失敗時 offers 傳空陣列，一律照原價
export default function useAddOnPricing(lines: Ref<CartLine[]>, offers: Ref<AddOnOffer[]>) {
  const pricing = computed(() => calculateAddOnPricing(
    lines.value.map(line => ({ listingId: line.listing.id, price: line.listing.price, quantity: line.quantity })),
    offers.value,
  ))
  const EMPTY: Omit<AddOnLinePricing, 'listingId'> = { quantity: 0, addOnQuantity: 0, addOnDiscount: 0, parts: [] }
  function pricingOf(listingId: number): Omit<AddOnLinePricing, 'listingId'> {
    return pricing.value.lines.find(line => line.listingId === listingId) ?? EMPTY
  }
  // 套用的活動名稱（多個以「、」連接，跟訂單快照一樣）
  function titleOf(listingId: number): string | null {
    const titles = [...new Set(pricingOf(listingId).parts.map(part => part.title))]
    return titles.length ? titles.join('、') : null
  }
  const itemsTotal = computed(() => lines.value.reduce((sum, line) => sum + line.listing.price * line.quantity, 0) - pricing.value.totalDiscount)
  return { pricing, pricingOf, titleOf, itemsTotal }
}
