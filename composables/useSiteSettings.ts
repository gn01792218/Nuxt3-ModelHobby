import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '~/utils/siteSetting'
import { COIN_DEFAULT_IMAGE, getEffectiveCoinRewardPercent } from '~/utils/coin'
import useApiBase from './api/useApiBase'

const SITE_SETTINGS_KEY = 'site-settings'

// 網站設定（站名、頁首、Logo、分頁圖示、分享預覽圖、公告、模幣圖示與比例）：全站共用同一個 key，app.vue 先抓、其他元件直接沿用；
// 抓不到時用預設值，不跳錯誤通知（網站照常顯示）
export default () => {
  const { useFetchApi } = useApiBase()
  const { data } = useFetchApi<SiteSettings>('/api/site-settings', 'get', undefined, {
    key: SITE_SETTINGS_KEY,
    dedupe: 'defer',
    silentError: true,
    getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
  })
  const siteSettings = computed<SiteSettings>(() => data.value ?? DEFAULT_SITE_SETTINGS)

  // 資料庫存的是 R2 上傳端點的網址（瀏覽器讀不到），顯示時一律轉成公開網址；空值回空字串
  const { getModelMainImagePublicUrl } = useMyModelImg()
  function toSiteImageSrc(url: string): string {
    return url ? getModelMainImagePublicUrl(url) : ''
  }
  const siteImages = computed(() => ({
    logo: toSiteImageSrc(siteSettings.value.logoUrl),
    favicon: toSiteImageSrc(siteSettings.value.faviconUrl),
    og: toSiteImageSrc(siteSettings.value.ogImageUrl),
    coin: toSiteImageSrc(siteSettings.value.coinImageUrl) || COIN_DEFAULT_IMAGE, //模幣圖示一定有值：沒上傳用預設圖
  }))

  // 實際套用的全站回饋比例（全站回饋關閉時是 0）：商品卡片、商品頁、購物車、上架表單算回饋都用這個，不要直接讀 coinRewardPercent
  const coinRewardPercent = computed(() => getEffectiveCoinRewardPercent(siteSettings.value))

  // 後台儲存成功後直接換成新資料，全站立即套用
  function setSiteSettings(settings: SiteSettings) {
    data.value = settings
  }

  return { siteSettings, siteImages, coinRewardPercent, toSiteImageSrc, setSiteSettings }
}
