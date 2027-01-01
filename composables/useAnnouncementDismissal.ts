import { getAnnouncementSignature, isAnnouncementVisible, type SiteSettings } from '~/utils/siteSetting'

type AnnouncementFields = Pick<SiteSettings, 'announcementEnabled' | 'announcementText' | 'announcementLink' | 'announcementStartsAt' | 'announcementEndsAt'>

// 全站公告是否被訪客關閉：識別碼（文字＋連結）存在 cookie（SSR 也讀得到，不會先閃一下），文字或連結改了會重新顯示
// 狀態放 useState 全站共用：公告列按關閉後，頁首的佔位高度也要同步變矮
export default () => {
  const cookie = useCookie<string | null>('site-announcement-dismissed', { maxAge: 60 * 60 * 24 * 90, sameSite: 'lax', default: () => null })
  const dismissed = useState<string | null>('site-announcement-dismissed', () => cookie.value)

  function isDismissed(announcement: AnnouncementFields): boolean {
    return dismissed.value === getAnnouncementSignature(announcement)
  }
  // 開啟、有文字、在期間內，而且這位訪客沒關過
  function isShown(announcement: AnnouncementFields): boolean {
    return isAnnouncementVisible(announcement) && !isDismissed(announcement)
  }
  function dismiss(announcement: AnnouncementFields) {
    const signature = getAnnouncementSignature(announcement)
    dismissed.value = signature
    cookie.value = signature
  }

  return { isShown, dismiss }
}
