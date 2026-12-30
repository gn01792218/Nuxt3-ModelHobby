import { readLandingSource } from '~/composables/useViewTracking'
import { isTrackablePath, type SourceInput } from '~/utils/pageView'

// 頁面瀏覽計次（規則見 docs/analytics.md）：前台公開頁面每次顯示完成送一次，同一頁只改網址參數（篩選、分頁）不重複計；從外部進站時順便帶上到訪來源
// 後台/會員/購物車/登入頁面不計（isTrackablePath）；站長與自動化瀏覽器的排除在 useViewTracking
export default defineNuxtPlugin((nuxtApp) => {
  const route = useRoute()
  const { trackPageView } = useViewTracking()
  let lastPath: string | null = null
  //進站來源在第一頁就讀（之後網址參數可能被改掉），跟著第一個要計次的頁面送出；第一頁不計次（例如登入頁）就留給下一頁
  let landingSource: SourceInput | null | undefined

  nuxtApp.hook('page:finish', () => {
    const path = route.path
    if (landingSource === undefined) landingSource = readLandingSource(route.query.utm_source)
    if (path === lastPath) return
    lastPath = path
    if (!isTrackablePath(path)) return
    const source = landingSource
    landingSource = null
    //不等計次結果：page:finish 的掛勾跑完才會收起載入條、捲回頁首，等待會拖慢每次換頁
    void trackPageView(path, source)
  })
})
