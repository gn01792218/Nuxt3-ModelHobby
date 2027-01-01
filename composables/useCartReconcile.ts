import useShopAPI from "~/composables/api/useShopAPI"
import type { PublicListingSummary } from "~/types/shop"
import { getCartAdjustedNotices, isSameCart, reconcileCart } from "~/utils/cart"

// 購物車頁、結帳頁共用：商品資料載入完成（canReconcile 變 true）時用最新的公開商品資料核對購物車
// 公開列表查不到的商品再問購物車狀態 API，分出被搶先下單與已售完或下架，產生給買家的提示（每次核對都重設，不留舊提示）
// 內容（含最新商品名稱）有變才寫回購物車；查詢失敗時退回只用購物車存的名稱
export default function useCartReconcile(listings: Ref<PublicListingSummary[]>, canReconcile: Ref<boolean>) {
  const { cart, replace } = useCart()
  const { getCartStatuses } = useShopAPI()
  const reconciled = computed(() => reconcileCart(cart.value, listings.value))
  const notices = ref<string[]>([])
  const allUnavailable = ref(false) //購物車原本有商品、核對後全部買不到
  const checking = ref(false)
  let run = 0

  watch(canReconcile, async (ready) => {
    if (!ready) return
    const current = ++run
    const { removed } = reconciled.value
    checking.value = removed.length > 0
    const statuses = removed.length ? (await getCartStatuses(removed)) ?? [] : []
    if (current !== run) return
    checking.value = false
    const result = reconcileCart(cart.value, listings.value, statuses)
    notices.value = getCartAdjustedNotices(result)
    allUnavailable.value = result.removed.length > 0 && !result.lines.length
    if (!isSameCart(cart.value, result.cart)) replace(result.cart)
  }, { immediate: true })

  return { reconciled, notices, allUnavailable, checking }
}
