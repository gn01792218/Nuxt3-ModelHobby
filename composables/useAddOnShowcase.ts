import useShopAPI from "~/composables/api/useShopAPI"
import type { AddOnOffer } from "~/types/addOn"
import type { PublicListingSummary } from "~/types/shop"
import { describeAddOnOffer, getAddOnEndingHint, isAddOnOfferActive } from "~/utils/addOn"
import { getListingAvailable, isListingPurchasable } from "~/utils/shopListing"
import { pickAddOnGroupItems, type AddOnGroup } from "./useAddOnGroups"

export type AddOnShowcaseGroup = AddOnGroup & { mains: PublicListingSummary[] }

// 商店頁的加購專區：所有進行中的活動，各自的活動商品與加購品（都只列買得到的）；兩者缺一就不列
export default function useAddOnShowcase(listings: Ref<PublicListingSummary[] | null | undefined>) {
  const { useAddOnOffers } = useShopAPI()
  const { data: offers } = useAddOnOffers()
  const groups = computed<AddOnShowcaseGroup[]>(() => {
    if (!offers.value || !listings.value) return []
    const byId = new Map(listings.value.map(listing => [listing.id, listing]))
    return offers.value
      .filter((offer: AddOnOffer) => isAddOnOfferActive(offer))
      .map(offer => ({
        offer,
        conditions: describeAddOnOffer(offer),
        endingHint: getAddOnEndingHint(offer.endsAt),
        mains: offer.mainListingIds.flatMap((id) => {
          const main = byId.get(id)
          return main && isListingPurchasable(main) && getListingAvailable(main) > 0 ? [main] : []
        }),
        items: pickAddOnGroupItems(offer.items.map(item => ({ item })), byId),
      }))
      .filter(group => group.mains.length && group.items.length)
  })
  return { groups }
}
