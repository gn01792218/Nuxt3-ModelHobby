import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { CDN_CACHE_ROUTES, CDN_CACHE_TAGS, CDN_IGNORE_QUERY_KEY, buildCdnCacheHeaders, getCdnCacheTag, getCdnTagsToPurge } from '@/utils/cdnCachePolicy'

// 白名單路徑對應的 handler 檔案：新增白名單時要一起加進來，讓下面的防呆檢查涵蓋
const HANDLER_FILES: Record<keyof typeof CDN_CACHE_ROUTES, string> = {
  '/api/myModels': 'server/api/myModels/index.get.ts',
  '/api/site-settings': 'server/api/site-settings/index.get.ts',
  '/api/model-options': 'server/api/model-options/index.get.ts',
  '/api/creators': 'server/api/creators/index.get.ts',
  '/api/shop/listings': 'server/api/shop/listings/index.get.ts',
  '/api/shop/kits': 'server/api/shop/kits/index.get.ts',
  '/api/poke/status': 'server/api/poke/status.get.ts',
}

// 這些呼叫代表 handler 會依登入者回不同內容，不能被 CDN 快取
const AUTH_PATTERNS = [/getRequestUser/, /requireOwner/, /requireUser/, /serverSupabase/, /getCookie/, /getHeader\(/, /authorization/i]

// 遞迴列出資料夾底下的檔案（相對專案根目錄、用 / 分隔）
function listFiles(dir: string): string[] {
  return readdirSync(resolve(process.cwd(), dir), { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? listFiles(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`])
}

function readSource(relativePath: string) {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf-8')
}

describe('cdnCachePolicy', () => {
  it('白名單只有這 7 支所有訪客內容相同的公開 API', () => {
    expect(CDN_CACHE_ROUTES).toEqual({
      '/api/myModels': 'models',
      '/api/site-settings': 'site-settings',
      '/api/model-options': 'model-options',
      '/api/creators': 'creators',
      '/api/shop/listings': 'listings',
      '/api/shop/kits': 'shop-kits',
      '/api/poke/status': 'poke-board',
    })
  })

  it('白名單 handler 不讀登入狀態，且經共用 util 加標頭', () => {
    expect(Object.keys(HANDLER_FILES).sort()).toEqual(Object.keys(CDN_CACHE_ROUTES).sort())
    for (const file of Object.values(HANDLER_FILES)) {
      const source = readSource(file)
      for (const pattern of AUTH_PATTERNS) expect(source, `${file} 不能有 ${pattern}`).not.toMatch(pattern)
      expect(source, `${file} 要呼叫 withPublicCdnCache`).toMatch(/withPublicCdnCache\(event,/)
    }
  })

  it('只有白名單的 handler 呼叫 withPublicCdnCache', () => {
    const files = listFiles('server')
      .filter(file => file.endsWith('.ts') && file !== 'server/utils/cdnCache.ts' && readSource(file).includes('withPublicCdnCache'))
    expect(files.sort()).toEqual(Object.values(HANDLER_FILES).sort())
  })

  it('只比對完全相同的路徑，忽略 query 與結尾斜線', () => {
    expect(getCdnCacheTag('/api/myModels')).toBe('models')
    expect(getCdnCacheTag('/api/shop/listings?modelId=3')).toBe('listings')
    expect(getCdnCacheTag('/api/creators/')).toBe('creators')
    expect(getCdnCacheTag('/api/myModels/admin')).toBeNull()
    expect(getCdnCacheTag('/api/myModels/public/1')).toBeNull()
    expect(getCdnCacheTag('/api/shop/kits/abc')).toBeNull()
    expect(getCdnCacheTag('/api/favorites/mine')).toBeNull()
  })

  it('白名單內加 CDN 快取與 tag，瀏覽器不快取；白名單外不加', () => {
    const headers = buildCdnCacheHeaders('/api/site-settings')!
    expect(headers['Netlify-CDN-Cache-Control']).toBe('public, durable, max-age=60, stale-while-revalidate=300')
    expect(headers['Netlify-Cache-Tag']).toBe('site-settings')
    expect(headers['Cache-Control']).toBe('public, max-age=0, must-revalidate')
    // 不讀 query 的路徑：亂加參數也共用同一份快取
    expect(headers['Netlify-Vary']).toBe(`query=${CDN_IGNORE_QUERY_KEY}`)
    expect(buildCdnCacheHeaders('/api/myModels?x=1')!['Netlify-Vary']).toBe(`query=${CDN_IGNORE_QUERY_KEY}`)
    expect(buildCdnCacheHeaders('/api/shop/listings?modelId=1')!['Netlify-Vary']).toBe('query=modelId')
    expect(buildCdnCacheHeaders('/api/me/profile')).toBeNull()
  })

  it('公開快取清除的 key 對應到同名 tag', () => {
    expect(getCdnTagsToPurge('all')).toEqual(CDN_CACHE_TAGS)
    expect(getCdnTagsToPurge(['models', 'model:3'])).toEqual(['models'])
    expect(getCdnTagsToPurge(['kit-promotions', 'festival-gifts', 'shop-kits'])).toEqual(['shop-kits'])
    expect(getCdnTagsToPurge(['site-settings'])).toEqual(['site-settings'])
    expect(getCdnTagsToPurge([])).toEqual([])
  })
})
