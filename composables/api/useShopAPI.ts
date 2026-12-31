import type { BatchEditListingRequest, BatchEditListingResult, BatchListingRequest, BatchListingResult, Listing, ListingConditionText, ListingFormRequest, ListingTemplate, ListingTemplateRequest, PublicListing, SellListingRequest, SellListingResponse, ShopContactInfo, ShopeeExportSetting, ShopeeExportTemplateFile, ShopeeExportTemplateInfo, ShopeeExportTemplateRequest } from "~/types/shop";
import useApiBase from "./useApiBase";
import { pickFreshCache } from "~/utils/freshCache";
import type { CartListingStatus } from "~/utils/cart";
import type { ShippingFeeTable } from "~/data/shop";
import type { AddOnOffer } from "~/types/addOn";
import type { AdminVacationSetting, ShopVacation } from "~/utils/shopVacation";

//公開商品列表（/api/shop/listings）的各個 key，「更多商品」可沿用其中任一份
export const LISTINGS_KEYS = ['shop-listings', 'sale-listings', 'shop-related-listings'] as const
const RELATED_LISTINGS_MAX_AGE = 5 * 60 * 1000

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()
  //各 key 最後一次成功抓取公開列表的時間（SSR 時在伺服器記錄、隨頁面傳到瀏覽器）
  const listingsFetchedAt = useState<Record<string, number>>('shop-listings-fetched-at', () => ({}))
  function recordListingsFetchedAt(key: string) {
    return ({ response }: { response: Response }) => {
      if (response.ok) listingsFetchedAt.value = { ...listingsFetchedAt.value, [key]: Date.now() }
    }
  }

  //公開：首頁區塊與商品列表要給搜尋引擎收錄，走 SSR
  //同一頁多個元件會呼叫（出清中、大家都想買），dedupe: 'defer' 讓同 key 共用進行中的請求，不要取消重發
  function useListings() {
    return useFetchApi<PublicListing[]>(`/api/shop/listings`, "get", undefined, {
      key: 'shop-listings',
      dedupe: 'defer',
      onResponse: recordListingsFetchedAt('shop-listings'),
    })
  }
  //模型卡片/展示頁的「販售中」按鈕用：每張卡片各呼叫一次，同 key 共用同一個請求（dedupe: 'defer'），
  //抓過就沿用已取得的資料（getCachedData），換頁時卡片不重抓；失敗時不跳通知、按鈕不顯示
  function useListingsSilently() {
    return useFetchApi<PublicListing[]>(`/api/shop/listings`, "get", undefined, {
      key: 'sale-listings',
      silentError: true,
      dedupe: 'defer',
      getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
      onResponse: recordListingsFetchedAt('sale-listings'),
    })
  }
  //商品頁「更多商品」用：lazy 不擋換頁；5 分鐘內抓過公開列表（列表頁、首頁、上一個商品頁）就直接沿用，超過才重抓
  //點進商品後明細一定會重抓，沿用的列表只影響推薦卡片會不會出現剛賣掉的商品
  function useRelatedListings() {
    const key = 'shop-related-listings'
    return useFetchApi<PublicListing[]>(`/api/shop/listings`, "get", undefined, {
      key,
      lazy: true,
      silentError: true,
      dedupe: 'defer',
      getCachedData: (cacheKey: string, nuxtApp: any) => {
        if (nuxtApp.isHydrating) return nuxtApp.payload.data[cacheKey]
        return pickFreshCache<PublicListing[]>(
          LISTINGS_KEYS.map(listingsKey => ({ data: nuxtApp.payload.data[listingsKey], fetchedAt: listingsFetchedAt.value[listingsKey] })),
          RELATED_LISTINGS_MAX_AGE,
        )
      },
      onResponse: recordListingsFetchedAt(key),
    })
  }
  //商品明細：lazy 不擋換頁（商品頁先顯示骨架畫面）；錯誤（例如已下架的 404）由商品頁自己顯示，不跳通知
  function useListing(id: number) {
    return useFetchApi<PublicListing>(`/api/shop/listings/${id}`, "get", undefined, { key: `shop-listing-${id}`, lazy: true, silentError: true })
  }
  //owner：賣場管理
  //帶 modelId 只取該模型的商品（含已下架、已售完）；載入失敗回傳 null，跟「沒有商品」的空陣列區分
  async function getAdminListings(modelId?: number) {
    const query = modelId ? `?modelId=${modelId}` : ''
    const listings = await fetchApiBase(`/api/shop/admin/listings${query}`, "get")
    return listings as Listing[] | null
  }
  async function addListing(payload: ListingFormRequest) {
    const listing = await fetchApiBase(`/api/shop/listings`, "post", payload)
    return listing as Listing | null
  }
  //批次上架：回傳建立成功的商品與失敗原因（能建的先建）
  async function addListingsBatch(payload: BatchListingRequest) {
    const result = await fetchApiBase(`/api/shop/listings/batch`, "post", payload)
    return result as BatchListingResult | null
  }
  async function updateListingsBatch(payload: BatchEditListingRequest) {
    const result = await fetchApiBase(`/api/shop/listings/batch`, "put", payload)
    return result as BatchEditListingResult | null
  }
  async function updateListing(id: number, payload: ListingFormRequest) {
    const listing = await fetchApiBase(`/api/shop/listings/${id}`, "put", payload)
    return listing as Listing | null
  }
  async function deleteListing(id: number) {
    const result = await fetchApiBase(`/api/shop/listings/${id}`, "delete")
    return result as { id: number } | null
  }
  //owner：賣出商品（拆分/更新購買紀錄並扣商品數量），失敗回傳 null（錯誤訊息由 API 層 toast）
  async function sellListing(id: number, payload: SellListingRequest) {
    const result = await fetchApiBase(`/api/shop/listings/${id}/sell`, "post", payload)
    return result as SellListingResponse | null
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

  //公開：全站休假設定（商店頁、商品頁、商品卡片、購物車都會用），同 key 共用進行中的請求、抓過就沿用；失敗時不跳通知（當作沒休假，下單時 server 會再檢查）
  function useSiteVacation() {
    return useFetchApi<{ site: ShopVacation | null }>(`/api/shop/vacation`, "get", undefined, {
      key: 'shop-site-vacation',
      silentError: true,
      dedupe: 'defer',
      getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
    })
  }
  //結帳頁用：每次載入都重抓最新設定；失敗不跳通知（當作沒休假，送出時 server 會再檢查）
  async function getSiteVacation() {
    return await fetchApiBase(`/api/shop/vacation`, "get", undefined, undefined, { silentError: true }) as { site: ShopVacation | null } | null
  }
  //owner：休假設定（全站與自己帳號的商店）與待處理訂單數；失敗不跳通知（頁面上方提示是背景載入，彈窗自己顯示載入失敗）
  async function getAdminVacation() {
    return await fetchApiBase(`/api/shop/admin/vacation`, "get", undefined, undefined, { silentError: true }) as AdminVacationSetting | null
  }
  async function updateVacation(target: 'site' | 'mine', vacation: ShopVacation) {
    return await fetchApiBase(`/api/shop/admin/vacation`, "put", { target, vacation }) as ShopVacation | null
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

  //owner：蝦皮批次上架 Excel 匯出設定
  async function getShopeeExportSetting() {
    const setting = await fetchApiBase(`/api/shop/shopee-export-setting`, "get")
    return setting as ShopeeExportSetting | null
  }
  async function updateShopeeExportSetting(payload: ShopeeExportSetting) {
    const setting = await fetchApiBase(`/api/shop/shopee-export-setting`, "put", payload)
    return setting as ShopeeExportSetting | null
  }

  //owner：已儲存的蝦皮範本（含賣場 ID，存在資料庫）；info 只有檔名與儲存時間，file 才帶檔案內容
  //info 請求失敗回傳 null，沒儲存過範本回傳 { template: null }
  async function getShopeeExportTemplateInfo() {
    const result = await fetchApiBase(`/api/shop/shopee-export-template`, "get")
    return result as { template: ShopeeExportTemplateInfo | null } | null
  }
  async function getShopeeExportTemplateFile() {
    const file = await fetchApiBase(`/api/shop/shopee-export-template/file`, "get")
    return file as ShopeeExportTemplateFile | null
  }
  async function updateShopeeExportTemplate(payload: ShopeeExportTemplateRequest) {
    const info = await fetchApiBase(`/api/shop/shopee-export-template`, "put", payload)
    return info as ShopeeExportTemplateInfo | null
  }
  async function deleteShopeeExportTemplate() {
    const result = await fetchApiBase(`/api/shop/shopee-export-template`, "delete")
    return !!result
  }

  //購物車裡公開列表查不到的商品：查是被搶先下單還是已無法購買；只是補充提示用，失敗回傳 null、不跳通知
  async function getCartStatuses(listingIds: number[]) {
    const result = await fetchApiBase(`/api/shop/cart-status?ids=${listingIds.join(',')}`, "get", undefined, undefined, { silentError: true })
    return result as CartListingStatus[] | null
  }

  //公開：超商運費級距表。運費表元件在商品頁、條款、購物車、結帳都會用，同 key 共用進行中的請求、抓過就沿用；
  //失敗時不跳通知（data 為 null，由各處顯示「運費載入失敗」），要拿最新費率（例如結帳頁重新載入）呼叫 refresh
  function useShippingFeeTable() {
    return useFetchApi<ShippingFeeTable>(`/api/shop/shipping-fees`, "get", undefined, {
      key: 'shipping-fee-table',
      silentError: true,
      dedupe: 'defer',
      getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
    })
  }
  //結帳頁用：每次載入都重抓最新費率（失敗回傳 null，跟商品資料一起顯示載入失敗）
  async function getShippingFeeTable() {
    const table = await fetchApiBase(`/api/shop/shipping-fees`, "get")
    return table as ShippingFeeTable | null
  }
  //owner：修改運費級距表
  async function updateShippingFeeTable(payload: ShippingFeeTable) {
    const table = await fetchApiBase(`/api/shop/shipping-fees`, "put", payload)
    return table as ShippingFeeTable | null
  }

  //公開：進行中的加購活動（商品頁、購物車用）；只在瀏覽器端抓，同 key 共用、抓過就沿用；失敗回傳 error，不跳通知（畫面照原價顯示）
  function useAddOnOffers() {
    return useFetchApi<AddOnOffer[]>(`/api/shop/add-on-offers`, "get", undefined, {
      key: 'shop-add-on-offers',
      server: false,
      lazy: true,
      silentError: true,
      dedupe: 'defer',
      getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
    })
  }
  //結帳頁用：每次載入都重抓最新的加購活動（失敗回傳 null，跟商品資料一起顯示載入失敗，避免金額跟 server 算的不一樣）
  async function getAddOnOffers() {
    const offers = await fetchApiBase(`/api/shop/add-on-offers`, "get")
    return offers as AddOnOffer[] | null
  }

  return {
    useAddOnOffers,
    getAddOnOffers,
    useShippingFeeTable,
    getShippingFeeTable,
    updateShippingFeeTable,
    getCartStatuses,
    getShopeeExportTemplateInfo,
    getShopeeExportTemplateFile,
    updateShopeeExportTemplate,
    deleteShopeeExportTemplate,
    getShopeeExportSetting,
    updateShopeeExportSetting,
    useSiteVacation,
    getSiteVacation,
    getAdminVacation,
    updateVacation,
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
    useRelatedListings,
    useListing,
    getAdminListings,
    sellListing,
    addListing,
    addListingsBatch,
    updateListingsBatch,
    updateListing,
    deleteListing,
  };
};
