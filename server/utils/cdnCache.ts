import type { H3Event } from 'h3'
import { buildCdnCacheHeaders, type CdnCacheTag } from '~/utils/cdnCachePolicy'

// Netlify CDN 快取：只給 utils/cdnCachePolicy.ts 白名單內的公開 GET API 用，資料抓成功後才呼叫（錯誤回應不能被快取）
// 這些 handler 不准讀登入狀態（getRequestUser、requireOwner、serverSupabase*），回應只能是對所有訪客相同的公開資料
export function withPublicCdnCache<T>(event: H3Event, data: T): T {
  const headers = event.method === 'GET' ? buildCdnCacheHeaders(event.path) : null
  if (!headers) {
    console.error('[cdnCache] 不在白名單的請求不加 CDN 快取標頭', event.method, event.path)
    return data
  }
  setResponseHeaders(event, headers)
  //回應前拿掉 Set-Cookie（server/plugins/publicCacheInvalidation.ts），避免把任何人的 cookie 一起快取
  event.context.publicCdnCache = true
  return data
}

function readNetlifyEnv(name: string): string | undefined {
  const netlify = (globalThis as { Netlify?: { env?: { get?: (key: string) => string | undefined } } }).Netlify
  return netlify?.env?.get?.(name) ?? process.env[name]
}

// 依 tag 清掉 Netlify CDN 快取（與 @netlify/functions 的 purgeCache 相同的 API）；
// 只在 Netlify 環境執行（有 NETLIFY_PURGE_API_TOKEN 才有），失敗只記 log，不影響寫入的回應
export async function purgeCdnCache(tags: CdnCacheTag[]) {
  if (!tags.length) return
  const token = readNetlifyEnv('NETLIFY_PURGE_API_TOKEN')
  if (!token) return
  const netlify = (globalThis as { Netlify?: { context?: { site?: { id?: string } } } }).Netlify
  const siteId = netlify?.context?.site?.id ?? readNetlifyEnv('SITE_ID')
  if (!siteId) {
    console.error('[cdnCache] 找不到 SITE_ID，無法清除 CDN 快取', tags)
    return
  }
  try {
    const response = await fetch('https://api.netlify.com/api/v1/purge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf8', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ site_id: siteId, cache_tags: tags }),
    })
    if (!response.ok) console.error('[cdnCache] 清除 CDN 快取失敗', response.status, tags)
  } catch (error) {
    console.error('[cdnCache] 清除 CDN 快取失敗', tags, error)
  }
}
