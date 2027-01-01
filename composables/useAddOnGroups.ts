import useShopAPI from "~/composables/api/useShopAPI"
import type { AddOnOffer, AddOnOfferItem } from "~/types/addOn"
import type { PublicListingSummary } from "~/types/shop"
import { describeAddOnOffer, getAddOnEndingHint, getAddOnOffersForMain } from "~/utils/addOn"
import { getListingAvailable, isListingPurchasable } from "~/utils/shopListing"

// remaining：購物車／結帳頁的加購推薦用，還能用加購價再加幾件（沒有時顯示每件活動商品可加購幾件）
export type AddOnGroupItem = { item: AddOnOfferItem, listing: PublicListingSummary, remaining?: number }
// progress：購物車裡的活動商品還沒達最低金額時的解鎖進度
export type AddOnGroupProgress = { mainAmount: number, minMainAmount: number, shortfall: number }
export type AddOnGroup = { offer: AddOnOffer, conditions: string[], endingHint: string | null, items: AddOnGroupItem[], progress?: AddOnGroupProgress }

// 加購品對上最新的公開商品資料：只留買得到、加購價低於目前售價的（加購區、加購推薦、加購專區共用）
export function pickAddOnGroupItems<T extends { item: AddOnOfferItem }>(entries: T[], byId: Map<number, PublicListingSummary>, excludeId?: number): (T & { listing: PublicListingSummary })[] {
  return entries.flatMap((entry) => {
    const listing = byId.get(entry.item.listingId)
    return listing && listing.id !== excludeId && isListingPurchasable(listing) && getListingAvailable(listing) > 0 && entry.item.price < listing.price
      ? [{ ...entry, listing }]
      : []
  })
}

// 商品頁加購區、加入購物車後的加購彈窗共用：這個商品是活動商品的進行中活動
// 活動或商品資料載入失敗時回傳空陣列（不顯示加購區）
export default function useAddOnGroups(mainListing: Ref<PublicListingSummary | null | undefined>, listings: Ref<PublicListingSummary[] | null | undefined>) {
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
        endingHint: getAddOnEndingHint(offer.endsAt),
        items: pickAddOnGroupItems(offer.items.map(item => ({ item })), byId, main.id),
      }))
      .filter(group => group.items.length)
  })
  return { groups }
}
