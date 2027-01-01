import type { PublicListingSummary } from "~/types/shop"
import type { AddOnGroup } from "~/composables/useAddOnGroups"
import { MAX_ITEM_QUANTITY } from "~/utils/order"

// 加入購物車（商品頁按鈕、商品卡片按鈕共用）：購物車已有的件數、還能不能再加，以及加入後的提示
// 這個商品有加購活動（addOnGroups）時，加入後改開加購彈窗（showAddOn、addedQuantity 給 ShopAddOnCartAddedModal），不跳一般的已加入提示
export default function useAddToCart(listing: Ref<PublicListingSummary>, addOnGroups: Ref<AddOnGroup[]>) {
  const { add, getQuantity, loaded } = useCart()
  const { trackCartAdd } = useViewTracking()
  const { sendToast } = useMyToast()
  const router = useRouter()
  const showAddOn = ref(false)
  const addedQuantity = ref(0)

  const available = computed(() => Math.min(getListingAvailable(listing.value), MAX_ITEM_QUANTITY))
  //購物車在瀏覽器載入後才有內容，SSR 時一律當作 0，避免畫面前後不一致
  const inCart = computed(() => loaded.value ? getQuantity(listing.value.id) : 0)
  const inCartFull = computed(() => inCart.value >= available.value)

  //回傳是否有加進購物車
  function addToCart(quantity = 1) {
    const result = add(listing.value, quantity)
    if (result.full) {
      sendToast({ title: '購物車已滿', description: '購物車最多放 20 種商品，請先結帳或移除部分商品', color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
      return false
    }
    trackCartAdd(listing.value.id)
    if (addOnGroups.value.length) {
      addedQuantity.value = result.quantity
      showAddOn.value = true
      return true
    }
    sendToast({
      id: 'cart-added',
      title: '已加入購物車',
      description: result.capped ? `剩餘數量有限，購物車內為 ${result.quantity} 件` : `購物車內共 ${result.quantity} 件`,
      color: 'green',
      icon: 'i-heroicons-shopping-cart',
      actions: [{ label: '前往購物車', click: () => router.push('/shop/cart') }],
    })
    return true
  }

  return { available, inCart, inCartFull, addToCart, showAddOn, addedQuantity }
}
