import { toPageTitle } from '~/utils/seo'

interface PageSeo {
  title?: string
  description?: string
  image?: string //分享預覽圖，需為絕對網址
}

// 頁面的標題、描述與分享預覽（Open Graph）一次設定；title 會自動接上網站名稱，沒給的欄位沿用 layout 的全站預設
export default (getter: () => PageSeo) => {
  const seo = computed(getter)
  const { siteSettings } = useSiteSettings()
  const title = computed(() => toPageTitle(seo.value.title, siteSettings.value.siteName))
  useSeoMeta({
    title,
    ogTitle: title,
    description: () => seo.value.description,
    ogDescription: () => seo.value.description,
    ogImage: () => seo.value.image,
  })
}
