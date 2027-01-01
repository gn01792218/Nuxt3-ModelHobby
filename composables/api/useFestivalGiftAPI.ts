import type { DigitalKitSummary } from "~/types/digitalKit";
import type {
  AdminFestivalGift, AdminFestivalGiftClaim, FestivalGiftBanner, FestivalGiftClaimResult, FestivalGiftDetail, FestivalGiftInput,
  FestivalGiftOptionKey, MyFestivalGiftNotice, MyFestivalGiftStatus,
} from "~/types/festivalGift";
import useApiBase from "./useApiBase";

export interface FestivalGiftChoices {
  kits: DigitalKitSummary[]
  coupons: { id: number, name: string, title: string, issue: string | null }[]
}

export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //公開：首頁與商店的節慶禮橫幅，只在瀏覽器端抓、同一頁多處共用一個請求，失敗就不顯示
  function useFestivalGiftBanners() {
    return useFetchApi<FestivalGiftBanner[]>(`/api/festival-gifts`, "get", undefined, {
      key: 'festival-gift-banners',
      server: false,
      lazy: true,
      silentError: true,
      dedupe: 'defer',
    })
  }
  //公開：領取頁（SSR，找不到時頁面回 404）
  function useFestivalGiftDetail(slug: string) {
    return useFetchApi<FestivalGiftDetail>(`/api/festival-gifts/${encodeURIComponent(slug)}`, "get", undefined, {
      key: `festival-gift:${slug}`,
      lazy: true,
      silentError: true,
    })
  }
  //會員：頭像提示與橫幅用（還沒領、已經領過的活動），背景讀取，失敗不跳通知
  async function getMyFestivalGiftNotice() {
    return await fetchApiBase(`/api/me/festival-gifts`, "get", undefined, undefined, { silentError: true }) as MyFestivalGiftNotice | null
  }
  async function getMyFestivalGiftStatus(slug: string) {
    return await fetchApiBase(`/api/me/festival-gifts/${encodeURIComponent(slug)}`, "get") as MyFestivalGiftStatus | null
  }
  async function claimFestivalGift(slug: string, option: FestivalGiftOptionKey | null) {
    return await fetchApiBase(`/api/me/festival-gifts/${encodeURIComponent(slug)}/claim`, "post", { option }) as FestivalGiftClaimResult | null
  }

  //owner：節慶禮管理
  async function getAdminFestivalGifts() {
    return await fetchApiBase(`/api/admin/festival-gifts`, "get") as AdminFestivalGift[] | null
  }
  async function getFestivalGiftChoices() {
    return await fetchApiBase(`/api/admin/festival-gifts/choices`, "get") as FestivalGiftChoices | null
  }
  async function createFestivalGift(input: FestivalGiftInput) {
    return await fetchApiBase(`/api/admin/festival-gifts`, "post", input) as AdminFestivalGift[] | null
  }
  async function updateFestivalGift(id: number, input: FestivalGiftInput) {
    return await fetchApiBase(`/api/admin/festival-gifts/${id}`, "put", input) as AdminFestivalGift[] | null
  }
  async function deleteFestivalGift(id: number) {
    return await fetchApiBase(`/api/admin/festival-gifts/${id}`, "delete") as AdminFestivalGift[] | null
  }
  //預覽會員在領取頁看到的內容（停用、還沒開始的活動也能看）
  async function getFestivalGiftPreview(id: number) {
    return await fetchApiBase(`/api/admin/festival-gifts/${id}/preview`, "get") as FestivalGiftDetail | null
  }
  async function getFestivalGiftClaims(id: number) {
    return await fetchApiBase(`/api/admin/festival-gifts/${id}/claims`, "get") as AdminFestivalGiftClaim[] | null
  }

  return {
    useFestivalGiftBanners, useFestivalGiftDetail, getMyFestivalGiftNotice, getMyFestivalGiftStatus, claimFestivalGift,
    getAdminFestivalGifts, getFestivalGiftChoices, createFestivalGift, updateFestivalGift, deleteFestivalGift, getFestivalGiftClaims, getFestivalGiftPreview,
  }
}
