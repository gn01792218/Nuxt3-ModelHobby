import { DEFAULT_SITE_SETTINGS, type SiteSettings } from '~/utils/siteSetting'
import useApiBase from './api/useApiBase'

const SITE_SETTINGS_KEY = 'site-settings'

// 網站設定（站名、頁首、Logo、分頁圖示、分享預覽圖、公告）：全站共用同一個 key，app.vue 先抓、其他元件直接沿用；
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

  // 後台儲存成功後直接換成新資料，全站立即套用
  function setSiteSettings(settings: SiteSettings) {
    data.value = settings
  }

  return { siteSettings, setSiteSettings }
}
