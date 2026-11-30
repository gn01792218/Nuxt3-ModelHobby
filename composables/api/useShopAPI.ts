import type { Listing, ListingConditionText, ListingFormRequest, ListingTemplate, ListingTemplateRequest, PublicListing, ShopContactInfo } from "~/types/shop";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //公開：首頁區塊與商品列表要給搜尋引擎收錄，走 SSR
  function useListings() {
    return useFetchApi<PublicListing[]>(`/api/shop/listings`, "get", undefined, { key: 'shop-listings' })
  }
  function useListing(id: number) {
    return useFetchApi<PublicListing>(`/api/shop/listings/${id}`, "get", undefined, { key: `shop-listing-${id}` })
  }
  async function getModelListings(modelId: number) {
    const listings = await fetchApiBase(`/api/shop/listings?modelId=${modelId}`, "get")
    return (listings ?? []) as PublicListing[]
  }
  //owner：上架管理
  //帶 modelId 只取該模型的商品（含已下架、已售完）
  async function getAdminListings(modelId?: number) {
    const query = modelId ? `?modelId=${modelId}` : ''
    const listings = await fetchApiBase(`/api/shop/admin/listings${query}`, "get")
    return (listings ?? []) as Listing[]
  }
  async function addListing(payload: ListingFormRequest) {
    const listing = await fetchApiBase(`/api/shop/listings`, "post", payload)
    return listing as Listing | null
  }
  async function updateListing(id: number, payload: ListingFormRequest) {
    const listing = await fetchApiBase(`/api/shop/listings/${id}`, "put", payload)
    return listing as Listing | null
  }
  async function deleteListing(id: number) {
    const result = await fetchApiBase(`/api/shop/listings/${id}`, "delete")
    return result as { id: number } | null
  }

  //owner：商品描述常用訊息範本
  async function getListingTemplates() {
    const templates = await fetchApiBase(`/api/shop/templates`, "get")
    return (templates ?? []) as ListingTemplate[]
  }
  async function addListingTemplate(payload: ListingTemplateRequest) {
    const template = await fetchApiBase(`/api/shop/templates`, "post", payload)
    return template as ListingTemplate | null
  }
  async function updateListingTemplate(id: number, payload: ListingTemplateRequest) {
    const template = await fetchApiBase(`/api/shop/templates/${id}`, "put", payload)
    return template as ListingTemplate | null
  }
  async function deleteListingTemplate(id: number) {
    const result = await fetchApiBase(`/api/shop/templates/${id}`, "delete")
    return result as { id: number } | null
  }

  //owner：各狀態的商品狀況文字，內容空白代表清除該狀態的設定
  async function getConditionTexts() {
    const conditions = await fetchApiBase(`/api/shop/conditions`, "get")
    return (conditions ?? []) as ListingConditionText[]
  }
  async function updateConditionText(status: number, content: string) {
    const condition = await fetchApiBase(`/api/shop/conditions/${status}`, "put", { content })
    return condition as ListingConditionText | null
  }

  //賣家聯絡資訊：讀取需登入（點擊時才抓，不走 SSR），儲存限 owner
  async function getContactInfo() {
    const info = await fetchApiBase(`/api/shop/contact-info`, "get")
    return info as ShopContactInfo | null
  }
  async function updateContactInfo(payload: ShopContactInfo) {
    const info = await fetchApiBase(`/api/shop/contact-info`, "put", payload)
    return info as ShopContactInfo | null
  }

  return {
    getContactInfo,
    updateContactInfo,
    getConditionTexts,
    updateConditionText,
    getListingTemplates,
    addListingTemplate,
    updateListingTemplate,
    deleteListingTemplate,
    useListings,
    useListing,
    getModelListings,
    getAdminListings,
    addListing,
    updateListing,
    deleteListing,
  };
};
