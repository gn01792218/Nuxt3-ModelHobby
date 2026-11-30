import type { H3Event } from 'h3'
import { createRateLimiter } from '~/utils/rateLimit'

// 收藏/取消收藏的頻率限制（依登入帳號計算，兩個動作合併計次）；要調整只改這裡
// 同帳號對同模型只能收藏一次，灌收藏數要靠大量帳號（由註冊防機器人處理），這裡只防腳本狂打 API，所以設寬鬆到一般人碰不到
export const FAVORITE_RATE_LIMIT = { limit: 30, windowMs: 60_000 }

const limiter = createRateLimiter(FAVORITE_RATE_LIMIT)

export function enforceFavoriteRateLimit(event: H3Event, userId: string) {
    const { allowed, retryAfterMs } = limiter.hit(userId)
    if (allowed) return
    const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
    setResponseHeader(event, 'Retry-After', retryAfterSeconds)
    throw createError({ statusCode: 429, message: `操作太頻繁，請 ${retryAfterSeconds} 秒後再試` })
}
