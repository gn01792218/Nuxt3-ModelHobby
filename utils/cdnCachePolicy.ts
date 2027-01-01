// Netlify CDN 快取的白名單：只有這些「所有訪客內容相同」的公開 GET API 能加 CDN 快取標頭（server/utils/cdnCache.ts）
// 值是 Netlify-Cache-Tag，與公開快取（server/utils/publicCache.ts）的 key 同名：寫入後清哪些 key，就清掉同名 tag 的 CDN 快取
// 新增前先確認 handler 不讀登入狀態、只回公開資料（資安規則見 docs/security.md）
export const CDN_CACHE_ROUTES = {
  '/api/myModels': 'models',
  '/api/site-settings': 'site-settings',
  '/api/model-options': 'model-options',
  '/api/creators': 'creators',
  '/api/shop/listings': 'listings',
  '/api/shop/kits': 'shop-kits',
  '/api/poke/status': 'poke-board',
} as const

export type CdnCacheTag = typeof CDN_CACHE_ROUTES[keyof typeof CDN_CACHE_ROUTES]

export const CDN_CACHE_TAGS: CdnCacheTag[] = Object.values(CDN_CACHE_ROUTES)

// CDN 快取秒數；過期後 stale-while-revalidate 期間先回舊資料、背景重抓
export const CDN_CACHE_MAX_AGE_SECONDS = 60
export const CDN_STALE_WHILE_REVALIDATE_SECONDS = 300

// 會改變回應內容的 query（不在清單裡的參數不進 CDN 快取的 key，避免亂加參數產生大量快取、繞過快取直接打資料庫）
const CDN_VARY_QUERY: Partial<Record<keyof typeof CDN_CACHE_ROUTES, string[]>> = {
  '/api/shop/listings': ['modelId'],
}

// 不讀 query 的路徑用這個不會有人帶的參數名稱當 Netlify-Vary：Netlify 把沒帶列出參數的請求歸到同一份快取，等於忽略所有 query
// （Netlify 沒有「忽略全部 query」的寫法，不加 Netlify-Vary 時函式回應會依完整 query 分快取）
export const CDN_IGNORE_QUERY_KEY = '__cdn_no_query'

// 路徑（不含 query、結尾斜線）完全相同才算在白名單；其餘回 null
export function getCdnCacheTag(path: string): CdnCacheTag | null {
  const cleanPath = path.split('?')[0].replace(/\/+$/, '')
  return (CDN_CACHE_ROUTES as Record<string, CdnCacheTag>)[cleanPath] ?? null
}

// 白名單內的路徑要加的回應標頭；不在白名單回 null
export function buildCdnCacheHeaders(path: string): Record<string, string> | null {
  const tag = getCdnCacheTag(path)
  if (!tag) return null
  const route = path.split('?')[0].replace(/\/+$/, '') as keyof typeof CDN_CACHE_ROUTES
  const varyQuery = CDN_VARY_QUERY[route] ?? [CDN_IGNORE_QUERY_KEY]
  const headers: Record<string, string> = {
    'Netlify-CDN-Cache-Control': `public, durable, max-age=${CDN_CACHE_MAX_AGE_SECONDS}, stale-while-revalidate=${CDN_STALE_WHILE_REVALIDATE_SECONDS}`,
    'Netlify-Cache-Tag': tag,
    // 瀏覽器不自己快取，每次都回 CDN 拿（CDN 有快取就很快）
    'Cache-Control': 'public, max-age=0, must-revalidate',
  }
  // 只依列出的參數分快取，其餘參數一律不影響快取
  headers['Netlify-Vary'] = `query=${varyQuery.join('|')}`
  return headers
}

// 公開快取清除的 key（utils/publicCachePolicy.ts 算出的 'all' 或 key 陣列）對應到要清的 CDN tag
export function getCdnTagsToPurge(keys: 'all' | string[]): CdnCacheTag[] {
  if (keys === 'all') return [...CDN_CACHE_TAGS]
  return CDN_CACHE_TAGS.filter(tag => keys.includes(tag))
}
