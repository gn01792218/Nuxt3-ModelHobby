import type { AdminDigitalKit, AdminKitCampaign, DigitalKit, KitCampaignInput, KitGrantResult, KitPromotion, KitProgress, KitShowcase, MyKitGift, MyKitGiftDetail } from "~/types/digitalKit";
import useApiBase from "./useApiBase";
import type { KitSaveResult } from "~/utils/digitalKit";
import { pickFreshCache } from "~/utils/freshCache";
import type { KitSaleSettingInput } from "~/utils/kitShop";

// 「買就送」宣傳資料超過這麼久就重抓：活動被停用或商品賣完後，開著的分頁不會一直顯示舊的宣傳
const KIT_PROMOTIONS_MAX_AGE = 5 * 60 * 1000

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()
  const promotionsFetchedAt = useState<number | null>('shop-kit-promotions-fetched-at', () => null)

  //會員：我的禮物
  async function getMyGifts() {
    return await fetchApiBase(`/api/me/gifts`, "get") as MyKitGift[] | null
  }
  //頭像選單紅點：背景讀取，失敗不跳通知
  async function getUnopenedGiftCount() {
    return await fetchApiBase(`/api/me/gifts/unopened`, "get", undefined, undefined, { silentError: true }) as { count: number } | null
  }
  async function getMyGift(id: number) {
    return await fetchApiBase(`/api/me/gifts/${id}`, "get") as MyKitGiftDetail | null
  }
  //自動存檔：失敗不跳通知，回傳狀態碼讓自動存檔決定要重試還是停下來說明原因
  async function saveGiftProgress(id: number, progress: KitProgress): Promise<KitSaveResult<{ progress: KitProgress, completedAt: string | null, shareToken: string | null }>> {
    let failedStatus: number | null = null
    const data = await fetchApiBase(`/api/me/gifts/${id}/progress`, "put", { progress }, undefined, { silentError: true, onError: (status) => { failedStatus = status ?? null } })
    return data ? { data } : { failedStatus }
  }
  //拆開禮盒：記下拆封時間（失敗不影響拆禮物，頂多紅點晚一點消失）
  async function openGift(id: number) {
    return await fetchApiBase(`/api/me/gifts/${id}/open`, "post", undefined, undefined, { silentError: true }) as { openedAt: string } | null
  }
  //作品名稱：同一盒有好幾份時區分用
  async function setGiftTitle(id: number, title: string) {
    return await fetchApiBase(`/api/me/gifts/${id}/title`, "put", { title }) as { title: string } | null
  }
  async function setGiftShare(id: number, enabled: boolean) {
    return await fetchApiBase(`/api/me/gifts/${id}/share`, "put", { enabled }) as { shareToken: string | null } | null
  }
  //公開：作品展示頁（只在瀏覽器端讀，3D 畫面也只能在瀏覽器畫）
  async function getShowcase(token: string) {
    return await fetchApiBase(`/api/kit-showcase/${encodeURIComponent(token)}`, "get", undefined, undefined, { silentError: true }) as KitShowcase | null
  }
  //owner：數位套件管理
  async function getAdminKits() {
    return await fetchApiBase(`/api/admin/digital-kits`, "get") as AdminDigitalKit[] | null
  }
  async function getAdminKit(slug: string) {
    return await fetchApiBase(`/api/admin/digital-kits/${encodeURIComponent(slug)}`, "get") as DigitalKit | null
  }
  async function grantKit(slug: string, userIds: string[], message: string) {
    return await fetchApiBase(`/api/admin/digital-kits/${encodeURIComponent(slug)}/gifts`, "post", { userIds, message }) as KitGrantResult | null
  }
  //限量總數（null 不限）
  async function setKitStockLimit(slug: string, stockLimit: number | null) {
    return await fetchApiBase(`/api/admin/digital-kits/${encodeURIComponent(slug)}/settings`, "put", { stockLimit }) as AdminDigitalKit[] | null
  }
  //站長：販售設定（售價、上架、商品說明）
  async function setKitSale(slug: string, sale: KitSaleSettingInput) {
    return await fetchApiBase(`/api/admin/digital-kits/${encodeURIComponent(slug)}/sale`, "put", sale) as AdminDigitalKit[] | null
  }
  async function revokeKitGift(id: number) {
    return await fetchApiBase(`/api/admin/digital-kits/gifts/${id}`, "delete") as AdminDigitalKit[] | null
  }

  //owner：「買就送」活動（放在 /api/shop 底下，寫入後公開快取自動清除）
  async function getKitCampaigns() {
    return await fetchApiBase(`/api/shop/kit-campaigns`, "get") as AdminKitCampaign[] | null
  }
  async function createKitCampaign(input: KitCampaignInput) {
    return await fetchApiBase(`/api/shop/kit-campaigns`, "post", input) as AdminKitCampaign[] | null
  }
  async function updateKitCampaign(id: number, input: KitCampaignInput) {
    return await fetchApiBase(`/api/shop/kit-campaigns/${id}`, "put", input) as AdminKitCampaign[] | null
  }
  async function deleteKitCampaign(id: number) {
    return await fetchApiBase(`/api/shop/kit-campaigns/${id}`, "delete") as AdminKitCampaign[] | null
  }
  //公開：進行中的「買就送」活動；商品卡片、商品頁、購物車共用同一個請求，只在瀏覽器端載入，失敗就不顯示宣傳
  function useKitPromotions() {
    return useFetchApi<KitPromotion[]>(`/api/shop/kit-promotions`, "get", undefined, {
      key: 'shop-kit-promotions',
      server: false,
      lazy: true,
      silentError: true,
      dedupe: 'defer',
      getCachedData: (key: string, nuxtApp: any) => pickFreshCache<KitPromotion[]>([{ data: nuxtApp.payload.data[key], fetchedAt: promotionsFetchedAt.value }], KIT_PROMOTIONS_MAX_AGE),
      onResponse: ({ response }: { response: Response }) => { if (response.ok) promotionsFetchedAt.value = Date.now() },
    })
  }

  return { openGift, getKitCampaigns, createKitCampaign, updateKitCampaign, deleteKitCampaign, useKitPromotions, getMyGifts, getUnopenedGiftCount, getMyGift, saveGiftProgress, setGiftShare, getShowcase, getAdminKits, getAdminKit, grantKit, revokeKitGift, setGiftTitle, setKitStockLimit, setKitSale }
}
