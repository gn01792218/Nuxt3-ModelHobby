import useShopAPI from "~/composables/api/useShopAPI"
import type { AddOnOffer, AddOnOfferItem } from "~/types/addOn"
import type { PublicListing } from "~/types/shop"
import { describeAddOnOffer, getAddOnOffersForMain } from "~/utils/addOn"
import { getListingAvailable, isListingPurchasable } from "~/utils/shopListing"

export type AddOnGroupItem = { item: AddOnOfferItem, listing: PublicListing }
export type AddOnGroup = { offer: AddOnOffer, conditions: string[], items: AddOnGroupItem[] }

// 商品頁加購區、加入購物車後的加購彈窗共用：這個商品是活動商品的進行中活動，加購品對上最新的公開商品資料
// 只列買得到、加購價低於目前售價的加購品；活動或商品資料載入失敗時回傳空陣列（不顯示加購區）
export default function useAddOnGroups(mainListing: Ref<PublicListing | null | undefined>, listings: Ref<PublicListing[] | null | undefined>) {
  const { useAddOnOffers } = useShopAPI()
  const { data: offers } = useAddOnOffers()
  const groups = computed<AddOnGroup[]>(() => {
    const main = mainListing.value
    if (!main || !offers.value || !listings.value) return []
    const byId = new Map(listings.value.map(listing => [listing.id, listing]))
    return getAddOnOffersForMain(offers.value, main.id)
      .map(offer => ({
        offer,
        conditions: describeAddOnOffer(offer),
        items: offer.items.flatMap((item) => {
          const listing = byId.get(item.listingId)
          return listing && listing.id !== main.id && isListingPurchasable(listing) && getListingAvailable(listing) > 0 && item.price < listing.price
            ? [{ item, listing }]
            : []
        }),
      }))
      .filter(group => group.items.length)
  })
  return { groups }
}
