import type { Listing, ListingConditionText, ListingFormRequest, ListingTemplate, ListingTemplateRequest, PublicListing, ShopContactInfo } from "~/types/shop";
import useApiBase from "./useApiBase";

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //公開：首頁區塊與商品列表要給搜尋引擎收錄，走 SSR
  //同一頁多個元件會呼叫（出清中、大家都想買、商品頁），dedupe: 'defer' 讓同 key 共用進行中的請求，不要取消重發
  function useListings() {
    return useFetchApi<PublicListing[]>(`/api/shop/listings`, "get", undefined, { key: 'shop-listings', dedupe: 'defer' })
  }
  //模型卡片/展示頁的「販售中」按鈕用：每張卡片各呼叫一次，同 key 共用同一個請求（dedupe: 'defer'），
  //抓過就沿用已取得的資料（getCachedData），換頁時卡片不重抓；失敗時不跳通知、按鈕不顯示
  function useListingsSilently() {
    return useFetchApi<PublicListing[]>(`/api/shop/listings`, "get", undefined, {
      key: 'sale-listings',
      silentError: true,
      dedupe: 'defer',
      getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
    })
  }
  function useListing(id: number) {
    return useFetchApi<PublicListing>(`/api/shop/listings/${id}`, "get", undefined, { key: `shop-listing-${id}` })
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
    useListingsSilently,
    useListing,
    getAdminListings,
    addListing,
    updateListing,
    deleteListing,
  };
};
