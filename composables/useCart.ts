import type { PublicListingSummary } from "~/types/shop"
import { addCartItem, getCartCount, normalizeCart, removeCartItem, setCartItemQuantity, type StoredCartItem } from "~/utils/cart"
import { getListingAvailable, getListingTitle } from "~/utils/shopListing"

// 購物車：存在瀏覽器 localStorage，未登入也能用；SSR 時為空，瀏覽器載入後由 plugins/cart.client.ts 讀回
// 存商品 id、數量與加入時的名稱（商品下架後提示用），價格與剩餘數量一律用最新的公開商品資料核對（utils/cart.ts 的 reconcileCart）
export const CART_STORAGE_KEY = 'hobby-time-cart'

export default () => {
  const cart = useState<StoredCartItem[]>('cart', () => [])
  const loaded = useState('cart-loaded', () => false)
  const count = computed(() => getCartCount(cart.value))

  function save(next: StoredCartItem[]) {
    cart.value = next
    if (import.meta.client) {
      try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next)) }
      catch { /* 無痕模式或空間不足時只保留在記憶體 */ }
    }
  }

  function load() {
    if (!import.meta.client) return
    try { cart.value = normalizeCart(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]')) }
    catch { cart.value = [] }
    loaded.value = true
  }
  // 修改前先確保已讀回：plugin 等瀏覽器閒置才讀，讀回前就加入商品的話，會拿記憶體裡的空購物車覆蓋掉原本存的內容
  function ensureLoaded() {
    if (!loaded.value) load()
  }

  // 加入購物車：數量最多到剩餘可買數量；回傳結果讓呼叫端顯示提示
  function add(listing: PublicListingSummary, quantity = 1) {
    ensureLoaded()
    const result = addCartItem(cart.value, listing.id, quantity, getListingAvailable(listing), getListingTitle(listing))
    if (!result.full) save(result.cart)
    return result
  }
  function setQuantity(listingId: number, quantity: number) {
    ensureLoaded()
    save(setCartItemQuantity(cart.value, listingId, quantity))
  }
  function remove(listingId: number) {
    ensureLoaded()
    save(removeCartItem(cart.value, listingId))
  }
  // 下單成功後移除已下單的商品
  function removeMany(listingIds: number[]) {
    ensureLoaded()
    save(cart.value.filter(item => !listingIds.includes(item.listingId)))
  }
  function replace(next: StoredCartItem[]) {
    save(next)
  }
  function getQuantity(listingId: number) {
    return cart.value.find(item => item.listingId === listingId)?.quantity ?? 0
  }

  return { cart, loaded, count, load, add, setQuantity, remove, removeMany, replace, getQuantity }
}
