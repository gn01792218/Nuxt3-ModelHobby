import useShopAPI from "~/composables/api/useShopAPI"
import type { AddOnOffer, AddOnOfferItem } from "~/types/addOn"
import type { PublicListingSummary } from "~/types/shop"
import { describeAddOnOffer, getAddOnEndingHint, getAddOnOffersForItem } from "~/utils/addOn"
import { getListingAvailable, isListingPurchasable } from "~/utils/shopListing"

export type AddOnItemHint = { offer: AddOnOffer, item: AddOnOfferItem, conditions: string[], endingHint: string | null, mains: PublicListingSummary[] }

// 加購品的商品頁提示：這個商品是哪些進行中活動的加購品、加購價多少、要搭配哪些活動商品（只列買得到的活動商品）
// 加購價不低於目前售價、或沒有買得到的活動商品時不列；活動或商品資料載入失敗時回傳空陣列
export default function useAddOnItemHints(listing: Ref<PublicListingSummary | null | undefined>, listings: Ref<PublicListingSummary[] | null | undefined>) {
  const { useAddOnOffers } = useShopAPI()
  const { data: offers } = useAddOnOffers()
  const hints = computed<AddOnItemHint[]>(() => {
    const current = listing.value
    if (!current || !offers.value || !listings.value) return []
    const byId = new Map(listings.value.map(entry => [entry.id, entry]))
    return getAddOnOffersForItem(offers.value, current.id)
      .filter(({ item }) => item.price < current.price)
      .map(({ offer, item }) => ({
        offer,
        item,
        conditions: describeAddOnOffer(offer),
        endingHint: getAddOnEndingHint(offer.endsAt),
        mains: offer.mainListingIds.flatMap((id) => {
          const main = byId.get(id)
          return main && main.id !== current.id && isListingPurchasable(main) && getListingAvailable(main) > 0 ? [main] : []
        }),
      }))
      .filter(hint => hint.mains.length)
      .sort((a, b) => a.item.price - b.item.price)
  })
  return { hints }
}
