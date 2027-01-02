import { getActiveAnnouncementItems, getAnnouncementItemSignature, type AnnouncementItem, type AnnouncementKey, type SiteSettings } from '~/utils/siteSetting'

const COOKIE_NAMES: Record<AnnouncementKey, string> = {
  site: 'site-announcement-dismissed',
  coin: 'coin-announcement-dismissed',
}
const COOKIE_OPTIONS = { maxAge: 60 * 60 * 24 * 90, sameSite: 'lax' as const, default: () => null }

// 公告是否被訪客關閉：站長公告與回饋公告分開記，各自把識別碼（文字＋連結）存在 cookie（SSR 也讀得到，不會先閃一下），文字或連結改了會重新顯示
// 狀態放 useState 全站共用：公告列按關閉後，頁首的佔位高度也要同步變矮
export default () => {
  const cookies = {
    site: useCookie<string | null>(COOKIE_NAMES.site, COOKIE_OPTIONS),
    coin: useCookie<string | null>(COOKIE_NAMES.coin, COOKIE_OPTIONS),
  }
  const dismissed = useState<Record<AnnouncementKey, string | null>>('announcement-dismissed', () => ({ site: cookies.site.value, coin: cookies.coin.value }))

  function isDismissed(item: AnnouncementItem): boolean {
    return dismissed.value[item.key] === getAnnouncementItemSignature(item)
  }
  // 目前要輪播的公告：該顯示（站長公告開啟且在期間內、全站回饋開啟）而且這位訪客沒關過
  function getShownItems(settings: SiteSettings): AnnouncementItem[] {
    return getActiveAnnouncementItems(settings).filter(item => !isDismissed(item))
  }
  function dismiss(item: AnnouncementItem) {
    const signature = getAnnouncementItemSignature(item)
    dismissed.value = { ...dismissed.value, [item.key]: signature }
    cookies[item.key].value = signature
  }

  return { getShownItems, dismiss }
}
