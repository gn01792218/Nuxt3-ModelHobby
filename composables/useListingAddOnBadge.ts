import useShopAPI from "~/composables/api/useShopAPI"
import type { PublicListingSummary } from "~/types/shop"
import { getListingAddOnBadge } from "~/utils/addOn"

// 商品卡片的加購標籤：每張卡片各呼叫一次，同 key 共用同一個請求；活動只在瀏覽器端載入，SSR 與載入失敗時不顯示
export default function useListingAddOnBadge(listing: Ref<PublicListingSummary>) {
  const { useAddOnOffers } = useShopAPI()
  const { data: offers } = useAddOnOffers()
  const badge = computed(() => offers.value ? getListingAddOnBadge(offers.value, listing.value) : { isMain: false, minAddOnPrice: null })
  return { badge }
}
