import type { H3Event } from 'h3'
import { createRateLimiter } from '~/utils/rateLimit'

// 一般會員可寫入的 API 的頻率限制（依登入帳號計算）；新增一般會員寫入 API 時在這裡加一組，要調整只改這裡
// 計數存在伺服器記憶體，serverless 多實例時各自計算，屬於基本防護；真正的上限（例如待付款訂單數）另在資料庫檢查

// 收藏/取消收藏（兩個動作合併計次）：同帳號對同模型只能收藏一次，這裡只防腳本狂打 API，設寬鬆到一般人碰不到
export const FAVORITE_RATE_LIMIT = { limit: 30, windowMs: 60_000 }
// 建立訂單：正常買家幾分鐘內不會下超過幾筆
export const ORDER_CREATE_RATE_LIMIT = { limit: 5, windowMs: 10 * 60_000 }
// 訂單動作（回報匯款、取消、確認收貨等）
export const ORDER_ACTION_RATE_LIMIT = { limit: 20, windowMs: 60_000 }

// 產生一個頻率限制檢查：超過時回 429 並帶 Retry-After
export function createRateLimitGuard(options: { limit: number, windowMs: number }) {
    const limiter = createRateLimiter(options)
    return (event: H3Event, key: string) => {
        const { allowed, retryAfterMs } = limiter.hit(key)
        if (allowed) return
        const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
        setResponseHeader(event, 'Retry-After', retryAfterSeconds)
        throw createError({ statusCode: 429, message: `操作太頻繁，請 ${retryAfterSeconds} 秒後再試` })
    }
}

export const enforceFavoriteRateLimit = createRateLimitGuard(FAVORITE_RATE_LIMIT)
export const enforceOrderCreateRateLimit = createRateLimitGuard(ORDER_CREATE_RATE_LIMIT)
export const enforceOrderActionRateLimit = createRateLimitGuard(ORDER_ACTION_RATE_LIMIT)
