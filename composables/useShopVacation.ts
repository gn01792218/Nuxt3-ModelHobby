import useShopAPI from '~/composables/api/useShopAPI'
import { getActiveVacation, getListVacation, type ActiveVacation, type ShopVacation } from '~/utils/shopVacation'

// 前台的商店休假狀態：全站設定共用 useSiteVacation 的資料（SSR、同 key），賣家設定隨公開商品帶出
// 載入失敗時當作沒休假，只影響顯示；能不能下單以結帳頁重抓的資料與 server 下單檢查為準
export default function useShopVacation() {
  const { useSiteVacation } = useShopAPI()
  const { data, refresh } = useSiteVacation()
  const siteVacation = computed(() => data.value?.site ?? null)
  const activeSiteVacation = computed(() => getActiveVacation(siteVacation.value, null))
  function getListingVacation(listing: { sellerVacation?: ShopVacation | null } | null | undefined): ActiveVacation | null {
    return listing ? getActiveVacation(siteVacation.value, listing.sellerVacation) : null
  }
  //商品列表（商店頁、首頁商品區）的休假橫幅：全站休假，或列表商品全都是休假中的賣家
  function getListingsVacation(listings: { sellerVacation?: ShopVacation | null }[]): ActiveVacation | null {
    return getListVacation(siteVacation.value, listings)
  }
  //同一個分頁裡設定會沿用第一次抓到的；會擋下結帳的頁面（購物車）進頁面時呼叫 refresh 重抓最新設定
  return { siteVacation, activeSiteVacation, getListingVacation, getListingsVacation, refresh }
}
