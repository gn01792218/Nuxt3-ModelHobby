import type { H3Event } from 'h3'
import { getPublicCacheKeysToClear } from '~/utils/publicCachePolicy'
import { getCdnTagsToPurge } from '~/utils/cdnCachePolicy'
import { purgeCdnCache } from '@/server/utils/cdnCache'

// 公開資料（任何訪客都看得到的模型清單、上架商品、sitemap 用資料）的伺服器端快取：
// 正式站存在 Netlify Blobs（serverless 每次執行的記憶體不共用），本機開發用記憶體（nuxt.config 的 nitro.storage / devStorage）
// 只准放公開資料，不准放站長版資料、使用者個資或任何依登入者而不同的內容
const STORAGE_BASE = 'public-cache'

// 保險用的最長存活時間：寫入 API 成功後會立即清除（server/plugins/publicCacheInvalidation.ts），這裡只是避免極少數清除與重新寫入交錯時留下舊資料
const MAX_AGE_MS = 60 * 60 * 1000

interface CacheEntry<T> {
    cachedAt: number
    value: T
}

function storage() {
    return useStorage(STORAGE_BASE)
}

// 有快取就直接回傳，沒有或過期才執行 loader 並寫回；loader 回傳 null/undefined（查無資料）不寫入；快取讀寫失敗時退回直接查詢，不讓快取問題擋住頁面
// maxAgeMs：變動很頻繁的資料（例如洞洞樂盤面）改用較短的存活時間，清除與重新寫入交錯時最多舊這麼久
export async function getCachedPublicData<T>(key: string, loader: () => Promise<T>, maxAgeMs = MAX_AGE_MS): Promise<T> {
    try {
        const entry = await storage().getItem<CacheEntry<T>>(key)
        if (entry && Date.now() - entry.cachedAt < maxAgeMs) return entry.value
    } catch (error) {
        console.error('[publicCache] 讀取快取失敗', error)
    }
    const value = await loader()
    if (value === null || value === undefined) return value
    try {
        await storage().setItem(key, { cachedAt: Date.now(), value } satisfies CacheEntry<T>)
    } catch (error) {
        console.error('[publicCache] 寫入快取失敗', error)
    }
    return value
}

// 清掉全部公開快取：任何會影響公開資料的寫入成功後呼叫；同名 tag 的 Netlify CDN 快取一起清（server/utils/cdnCache.ts）
export async function clearPublicCache() {
    await Promise.all([
        storage().clear().catch(error => console.error('[publicCache] 清除快取失敗', error)),
        purgeCdnCache(getCdnTagsToPurge('all')),
    ])
}

// 只清指定的 key（例如收藏只影響模型清單與該模型）
export async function clearPublicCacheKeys(keys: string[]) {
    await Promise.all([
        Promise.all(keys.map(key => storage().removeItem(key))).catch(error => console.error('[publicCache] 清除快取失敗', keys, error)),
        purgeCdnCache(getCdnTagsToPurge(keys)),
    ])
}

// 寫入 API 成功後要清哪些快取（'all'、指定的 key 或 null 不清），規則見 utils/publicCachePolicy.ts
export function getPublicCacheClearTarget(event: H3Event) {
    return getPublicCacheKeysToClear(event.method, event.path)
}
