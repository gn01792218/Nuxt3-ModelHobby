import type { AddOnPromotionInput, AdminAddOnPromotion } from "~/types/addOn";
import useApiBase from "./useApiBase";

// owner：加購活動管理（公開的進行中活動在 useShopAPI 的 useAddOnOffers，結帳頁由 checkout-data 一起回傳）
export default () => {
  const { fetchApiBase } = useApiBase()

  async function getAdminAddOns() {
    return await fetchApiBase(`/api/shop/add-ons`, "get") as AdminAddOnPromotion[] | null
  }
  async function createAddOn(payload: AddOnPromotionInput) {
    return await fetchApiBase(`/api/shop/add-ons`, "post", payload) as AdminAddOnPromotion | null
  }
  async function updateAddOn(id: number, payload: AddOnPromotionInput) {
    return await fetchApiBase(`/api/shop/add-ons/${id}`, "put", payload) as AdminAddOnPromotion | null
  }
  //刪除成功回傳刪除後的清單
  async function deleteAddOn(id: number) {
    return await fetchApiBase(`/api/shop/add-ons/${id}`, "delete") as AdminAddOnPromotion[] | null
  }

  return { getAdminAddOns, createAddOn, updateAddOn, deleteAddOn }
}
