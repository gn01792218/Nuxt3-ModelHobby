import type { ShopKit } from "~/types/digitalKit";
import type { KitCheckoutRequest } from "~/types/order";
import useApiBase from "./useApiBase";

// 商店的數位套件：列表與商品頁要 SSR（公開資料），下單在瀏覽器端送出
export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //商店列表與商品頁共用同一個 key，換頁不重抓
  function useShopKits() {
    return useFetchApi<ShopKit[]>(`/api/shop/kits`, "get", undefined, { key: 'shop-kits', dedupe: 'defer' })
  }
  //商品頁：找不到（下架）由頁面顯示，不跳通知
  function useShopKit(slug: string) {
    return useFetchApi<ShopKit>(`/api/shop/kits/${encodeURIComponent(slug)}`, "get", undefined, { key: `shop-kit:${slug}`, lazy: true, silentError: true })
  }
  async function createKitOrder(payload: KitCheckoutRequest) {
    return await fetchApiBase(`/api/shop/kit-orders`, "post", payload) as { orderNo: string } | null
  }

  return { useShopKits, useShopKit, createKitOrder }
}
