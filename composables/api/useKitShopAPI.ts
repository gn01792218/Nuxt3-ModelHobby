import type { KitCoinRedeemResult, ShopKit } from "~/types/digitalKit";
import type { KitCheckoutRequest } from "~/types/order";
import useApiBase from "./useApiBase";

// 商店的數位套件：列表與商品頁要 SSR（公開資料），下單與模幣兌換在瀏覽器端送出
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

  //用模幣兌換一盒：帶上畫面上看到的兌換價，跟最新的不同時 server 會拒絕
  async function redeemKitWithCoins(slug: string, expectedCoinPrice: number) {
    return await fetchApiBase(`/api/shop/kits/${encodeURIComponent(slug)}/coin-redeem`, "post", { expectedCoinPrice }) as KitCoinRedeemResult | null
  }

  return { useShopKits, useShopKit, createKitOrder, redeemKitWithCoins }
}
