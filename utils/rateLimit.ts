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

// 只計「不同的值」的頻率限制：同一個 key 在 windowMs 內最多試 limit 個不同的值，重複送出已試過的值不再計次
// 用於猜碼防護（例如優惠碼）：同一個代碼重算不算新的嘗試，換新代碼才算
export function createDistinctRateLimiter(options: { limit: number, windowMs: number }) {
  const tried = new Map<string, Map<string, number>>()

  function hit(key: string, value: string, now = Date.now()): RateLimitResult {
    const windowStart = now - options.windowMs
    const values = tried.get(key) ?? new Map<string, number>()
    for (const [otherValue, time] of values) {
      if (time <= windowStart) values.delete(otherValue)
    }
    if (values.has(value)) {
      tried.set(key, values)
      return { allowed: true, retryAfterMs: 0 }
    }
    if (values.size >= options.limit) {
      tried.set(key, values)
      return { allowed: false, retryAfterMs: Math.min(...values.values()) + options.windowMs - now }
    }
    values.set(value, now)
    tried.set(key, values)
    if (tried.size > 1000) {
      for (const [otherKey, otherValues] of tried) {
        if (![...otherValues.values()].some(time => time > windowStart)) tried.delete(otherKey)
      }
    }
    return { allowed: true, retryAfterMs: 0 }
  }

  return { hit }
}
