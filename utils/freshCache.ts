export interface CacheEntry<T> {
    data: T | null | undefined
    fetchedAt: number | null | undefined
}

// 從多份快取中挑出抓取時間在 maxAgeMs 內、且最新的一份資料；都過期或沒有資料時回傳 undefined（代表要重抓）
export function pickFreshCache<T>(entries: CacheEntry<T>[], maxAgeMs: number, now: number = Date.now()): T | undefined {
    let freshest: CacheEntry<T> | undefined
    for (const entry of entries) {
        if (entry.data == null || entry.fetchedAt == null) continue
        if (now - entry.fetchedAt > maxAgeMs) continue
        if (!freshest || entry.fetchedAt > (freshest.fetchedAt as number)) freshest = entry
    }
    return freshest?.data ?? undefined
}
