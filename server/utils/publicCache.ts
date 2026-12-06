import type { H3Event } from 'h3'
import { isPublicDataWrite } from '~/utils/publicCachePolicy'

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
export async function getCachedPublicData<T>(key: string, loader: () => Promise<T>): Promise<T> {
    try {
        const entry = await storage().getItem<CacheEntry<T>>(key)
        if (entry && Date.now() - entry.cachedAt < MAX_AGE_MS) return entry.value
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

// 清掉全部公開快取：任何會影響公開資料的寫入成功後呼叫
export async function clearPublicCache() {
    try {
        await storage().clear()
    } catch (error) {
        console.error('[publicCache] 清除快取失敗', error)
    }
}

// 寫入 API 成功後要不要清快取，規則見 utils/publicCachePolicy.ts
export function shouldClearPublicCache(event: H3Event) {
    return isPublicDataWrite(event.method, event.path)
}
