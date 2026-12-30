import { buildTaggedShareUrl } from '~/utils/pageView'

// 分享選單提供的平台；value 同時是 utm_source 標記（瀏覽統計歸類用）
export const SHARE_PLATFORMS = [
  { value: 'line', label: 'LINE', icon: 'i-heroicons-chat-bubble-oval-left' },
  { value: 'facebook', label: 'Facebook', icon: 'i-heroicons-hand-thumb-up' },
  { value: 'threads', label: 'Threads', icon: 'i-heroicons-at-symbol' },
] as const
export type SharePlatform = typeof SHARE_PLATFORMS[number]['value']

// 系統分享面板與複製連結無法得知分享到哪個平台，統一用這個標記
export const GENERIC_SHARE_TAG = 'share'

// 分享訊息：名稱（含網站名稱）換行接網址，複製與帶文字的平台共用
export function buildShareMessage(text: string, url: string): string {
  return `${text}\n${url}`
}

// 開啟各平台分享頁的網址；url 應已帶好來源標記。Facebook 不接受預填文字，名稱由網址的分享預覽（og:title）顯示
export function buildPlatformShareUrl(platform: SharePlatform, url: string, text: string): string {
  switch (platform) {
    case 'line':
      // 官方分享按鈕網址，桌機與手機都能用（line.me/R/share 在桌機會被導回 LINE 首頁）
      return `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
    case 'threads':
      return `https://www.threads.net/intent/post?text=${encodeURIComponent(buildShareMessage(text, url))}`
  }
}

// 分享網址加上來源標記；網址不合法時退回原網址
export function buildShareUrl(url: string, tag: string): string {
  return buildTaggedShareUrl(url, tag) ?? url
}
