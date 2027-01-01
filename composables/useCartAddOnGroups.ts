import type { AddOnOffer } from "~/types/addOn"
import type { PublicListingSummary } from "~/types/shop"
import { MAX_ITEM_QUANTITY } from "~/utils/order"
import { getListingAvailable } from "~/utils/shopListing"
import { describeAddOnOffer, getAddOnEndingHint, getCartAddOnSuggestions, type AddOnPricing } from "~/utils/addOn"
import { pickAddOnGroupItems, type AddOnGroup } from "./useAddOnGroups"

// 購物車頁、結帳頁的加購推薦與解鎖進度：購物車裡有活動商品的活動，列出還能用加購價再加的加購品（計算在 getCartAddOnSuggestions）
// 購物車裡已達剩餘件數（或單品上限）、加不進去的加購品不列
export default function useCartAddOnGroups(pricing: Ref<AddOnPricing>, offers: Ref<AddOnOffer[]>, listings: Ref<PublicListingSummary[]>) {
  const { getQuantity } = useCart()
  const groups = computed<AddOnGroup[]>(() => {
    const byId = new Map(listings.value.map(listing => [listing.id, listing]))
    return getCartAddOnSuggestions(pricing.value, offers.value).flatMap((suggestion) => {
      const offer = offers.value.find(entry => entry.id === suggestion.offerId)!
      const items = pickAddOnGroupItems(suggestion.items, byId)
        .filter(entry => getQuantity(entry.listing.id) < Math.min(getListingAvailable(entry.listing), MAX_ITEM_QUANTITY))
      if (!items.length) return []
      return [{
        offer,
        conditions: describeAddOnOffer(offer),
        endingHint: getAddOnEndingHint(offer.endsAt),
        items,
        progress: suggestion.unlocked ? undefined : { mainAmount: suggestion.mainAmount, minMainAmount: offer.minMainAmount, shortfall: suggestion.shortfall },
      }]
    })
  })
  return { groups }
}
