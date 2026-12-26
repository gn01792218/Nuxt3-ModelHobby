import { CART_STORAGE_KEY } from "~/composables/useCart"

// 瀏覽器端等水合完成（onNuxtReady）才讀回 localStorage 的購物車（SSR 時沒有購物車內容，提早讀會造成水合不一致）；其他分頁改了購物車時同步過來
export default defineNuxtPlugin(() => {
  const { load } = useCart()
  onNuxtReady(load)
  window.addEventListener('storage', (event) => {
    if (event.key === CART_STORAGE_KEY) load()
  })
})
