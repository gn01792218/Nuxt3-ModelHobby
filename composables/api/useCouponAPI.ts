import type { AdminCoupon, AdminCouponDetail, CouponBuyer, CouponGrantResult, CouponInput, CouponQuoteResponse, MyCouponsResponse, PublicPromotion } from "~/types/coupon";
import type { CoinSummary } from "~/types/coin";
import type { CartItem } from "~/types/order";
import type { ShippingMethod } from "~/data/shop";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //公開：商店與購物車的優惠宣傳，只在瀏覽器端抓（期間依買家時區顯示，也不必給搜尋引擎收錄）；失敗就不顯示宣傳
  function usePromotions() {
    return useFetchApi<PublicPromotion[]>(`/api/shop/promotions`, "get", undefined, {
      key: 'shop-promotions',
      server: false,
      lazy: true,
      silentError: true,
      dedupe: 'defer',
    })
  }
  //結帳試算：沒輸入優惠碼時是背景試算，失敗不跳通知；輸入優惠碼時錯誤（例如太頻繁）要讓買家知道
  async function quoteCoupons(items: CartItem[], shippingMethod: ShippingMethod, code: string | null) {
    return await fetchApiBase(`/api/shop/coupon-quote`, "post", { items, shippingMethod, code }, undefined, { silentError: !code }) as CouponQuoteResponse | null
  }
  //會員：我的優惠券（專屬券＋全站優惠）
  async function getMyCoupons() {
    return await fetchApiBase(`/api/shop/my-coupons`, "get") as MyCouponsResponse | null
  }
  //會員：自己的模幣餘額與異動，背景讀取
  async function getMyCoins() {
    return await fetchApiBase(`/api/me/coins`, "get", undefined, undefined, { silentError: true }) as CoinSummary | null
  }
  //會員：輸入只送模幣的優惠碼領取模幣，回傳入帳枚數與最新的模幣摘要；錯誤（無效、已領過、太頻繁）跳通知
  async function redeemCoinCode(code: string) {
    return await fetchApiBase(`/api/me/coin-redeem`, "post", { code }) as { coins: number, summary: CoinSummary } | null
  }
  //owner：優惠券管理
  async function getAdminCoupons() {
    return await fetchApiBase(`/api/shop/coupons`, "get") as AdminCoupon[] | null
  }
  async function createCoupon(payload: CouponInput) {
    return await fetchApiBase(`/api/shop/coupons`, "post", payload) as AdminCoupon | null
  }
  async function updateCoupon(id: number, payload: CouponInput) {
    return await fetchApiBase(`/api/shop/coupons/${id}`, "put", payload) as AdminCoupon | null
  }
  async function deleteCoupon(id: number) {
    return await fetchApiBase(`/api/shop/coupons/${id}`, "delete") as AdminCoupon[] | null
  }
  async function getCouponDetail(id: number) {
    return await fetchApiBase(`/api/shop/coupons/${id}/detail`, "get") as AdminCouponDetail | null
  }
  async function getCouponBuyers() {
    return await fetchApiBase(`/api/shop/coupons/buyers`, "get") as CouponBuyer[] | null
  }
  async function grantCoupon(id: number, userIds: string[], emails: string) {
    return await fetchApiBase(`/api/shop/coupons/${id}/grants`, "post", { userIds, emails }) as CouponGrantResult | null
  }
  async function revokeCouponGrant(id: number, grantId: number) {
    return await fetchApiBase(`/api/shop/coupons/${id}/grants/${grantId}`, "delete") as AdminCouponDetail | null
  }

  return {
    usePromotions,
    quoteCoupons,
    getMyCoupons,
    getMyCoins,
    redeemCoinCode,
    getAdminCoupons,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    getCouponDetail,
    getCouponBuyers,
    grantCoupon,
    revokeCouponGrant,
  }
}
