import useAnalyticsAPI from '~/composables/api/useAnalyticsAPI'
import { isValidVisitorId, type SourceInput } from '~/utils/pageView'

// 瀏覽統計的前端計次（規則見 docs/analytics.md）：頁面瀏覽由 plugins/page-view.client.ts 呼叫，加入購物車由加入購物車的地方呼叫
// 不計：站長（登入時）、自動化瀏覽器（navigator.webdriver）；搜尋引擎等機器人由 server 依 User-Agent 略過
const VISITOR_ID_KEY = 'page-view-visitor-id'
// 這個分頁是否已記過到訪來源（sessionStorage：關掉分頁就清掉，重新整理不會重複計）
const LANDED_KEY = 'page-view-landed'

// 匿名訪客代碼存在瀏覽器本機，只用來辨識「同一個瀏覽器當天是否來過」；無法使用 localStorage 時每次都是新訪客
function getVisitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_ID_KEY)
    if (isValidVisitorId(saved)) return saved
    const created = crypto.randomUUID()
    localStorage.setItem(VISITOR_ID_KEY, created)
    return created
  } catch {
    return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  }
}

// 這個分頁第一次進站的來源：連結上的 utm_source 標記與來源網站的網域（不取完整網址）；從本站其他分頁開過來的不算到訪
// 同一個分頁只回傳一次，之後（含重新整理）都回傳 null
export function readLandingSource(utmSource: unknown): SourceInput | null {
  try {
    if (sessionStorage.getItem(LANDED_KEY)) return null
    sessionStorage.setItem(LANDED_KEY, '1')
  } catch {
    //無法使用 sessionStorage 時照樣計，重新整理可能重複計
  }
  let referrerHost: string | undefined
  try {
    referrerHost = document.referrer ? new URL(document.referrer).hostname : undefined
  } catch {
    referrerHost = undefined
  }
  const internal = referrerHost === location.hostname
  const utm = typeof utmSource === 'string' ? utmSource : undefined
  if (internal && !utm) return null
  return { utm, referrerHost: internal ? undefined : referrerHost }
}

export default function useViewTracking() {
  const { ensureOwnerStatus } = useOwner()
  const { recordView, recordCartAdd } = useAnalyticsAPI()

  async function shouldTrack() {
    if (!import.meta.client || navigator.webdriver) return false
    return !(await ensureOwnerStatus())
  }

  // source：從外部進站的第一頁才帶，另計一次到訪來源
  async function trackPageView(path: string, source: SourceInput | null = null) {
    if (await shouldTrack()) await recordView(getVisitorId(), path, source)
  }
  // 不等結果、失敗也不影響加入購物車
  function trackCartAdd(listingId: number) {
    shouldTrack().then((track) => {
      if (track) recordCartAdd(getVisitorId(), listingId)
    })
  }

  return { trackPageView, trackCartAdd }
}
