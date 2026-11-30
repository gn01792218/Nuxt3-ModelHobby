// 滑動視窗頻率限制：同一個 key 在 windowMs 內最多 limit 次，超過時回傳還要等多久
// 狀態存在記憶體：同一個伺服器實例內有效，伺服器重啟或多實例（serverless）時各自計算，屬於基本防護
export interface RateLimitResult {
  allowed: boolean
  retryAfterMs: number
}

export function createRateLimiter(options: { limit: number, windowMs: number }) {
  const hits = new Map<string, number[]>()

  function hit(key: string, now = Date.now()): RateLimitResult {
    const windowStart = now - options.windowMs
    const recent = (hits.get(key) ?? []).filter(time => time > windowStart)
    if (recent.length >= options.limit) {
      hits.set(key, recent)
      return { allowed: false, retryAfterMs: recent[0] + options.windowMs - now }
    }
    recent.push(now)
    hits.set(key, recent)
    //順手清掉已過期的 key，避免記憶體一直長大
    if (hits.size > 1000) {
      for (const [otherKey, times] of hits) {
        if (!times.some(time => time > windowStart)) hits.delete(otherKey)
      }
    }
    return { allowed: true, retryAfterMs: 0 }
  }

  return { hit }
}
