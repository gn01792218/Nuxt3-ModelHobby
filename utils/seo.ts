// SEO 共用：網站名稱、絕對網址、sitemap 產生
import { DEFAULT_SITE_SETTINGS } from './siteSetting'

// 預設網站名稱；實際顯示用後台「網站設定」的站名（useSiteSettings）
export const SITE_NAME = DEFAULT_SITE_SETTINGS.siteName

// 結構化資料（WebSite）的品牌別名：名稱用網站設定的網站名稱、簡稱也列入別名；這裡保留舊品牌的各種寫法，改名後搜尋舊名稱仍對應到本站
export const SITE_ALTERNATE_NAMES = ['Hobby 模時間', 'Hobby 模時間 Time', '模時間', 'Hobby Time', 'Hobby模時間']

// 搜尋引擎可以收錄的固定公開頁面；會員/後台/登入頁面不列入，並由 robots.txt 禁止收錄
export const SITEMAP_STATIC_PATHS = ['/', '/shop', '/creator', '/privacy', '/terms']
export const ROBOTS_DISALLOW_PATHS = ['/User/', '/login', '/signUp', '/forgotPassword', '/resetPassword', '/shop/cart', '/shop/checkout', '/shop/order/', '/kit/']

// 頁面標題：「頁面名稱 | 網站名稱」，沒有頁面名稱時只用網站名稱；siteName 沒給時用預設站名
export function toPageTitle(pageTitle?: string, siteName = SITE_NAME): string {
  const title = pageTitle?.trim()
  return title ? `${title} | ${siteName}` : siteName
}

// 站內路徑轉成絕對網址；路徑不帶查詢字串與錨點（canonical 用），網站網址結尾的斜線會去掉
export function toAbsoluteUrl(siteUrl: string, path: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  const cleanPath = path.split(/[?#]/)[0] || '/'
  return `${base}${cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`}`
}

// 首頁的 WebSite 結構化資料（JSON-LD 字串）；把 < 轉成 <，內容即使含 </script> 也不會跳出 script 標籤
export function buildWebSiteJsonLd(siteUrl: string, names: { siteName: string, shortName: string } = DEFAULT_SITE_SETTINGS): string {
  const alternateName = [...new Set([names.shortName, ...SITE_ALTERNATE_NAMES])].filter(name => name && name !== names.siteName)
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: names.siteName,
    alternateName,
    url: toAbsoluteUrl(siteUrl, '/'),
  }
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

function escapeXml(text: string): string {
  return text.replace(/[<>&'"]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[char]!))
}

export function buildSitemapXml(siteUrl: string, paths: string[]): string {
  const urls = [...new Set(paths)]
    .map(path => `  <url><loc>${escapeXml(toAbsoluteUrl(siteUrl, path))}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export function buildRobotsTxt(siteUrl: string): string {
  return [
    'User-agent: *',
    ...ROBOTS_DISALLOW_PATHS.map(path => `Disallow: ${path}`),
    '',
    `Sitemap: ${toAbsoluteUrl(siteUrl, '/sitemap.xml')}`,
    '',
  ].join('\n')
}
