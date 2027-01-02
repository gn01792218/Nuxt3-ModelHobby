import type { H3Event } from 'h3'
import { createDistinctRateLimiter, createRateLimiter } from '~/utils/rateLimit'

// 一般會員可寫入的 API 的頻率限制（依登入帳號計算）；新增一般會員寫入 API 時在這裡加一組，要調整只改這裡
// 計數存在伺服器記憶體，serverless 多實例時各自計算，屬於基本防護；真正的上限（例如待付款訂單數）另在資料庫檢查

// 收藏/取消收藏（兩個動作合併計次）：同帳號對同模型只能收藏一次，這裡只防腳本狂打 API，設寬鬆到一般人碰不到
export const FAVORITE_RATE_LIMIT = { limit: 30, windowMs: 60_000 }
// 建立訂單：正常買家幾分鐘內不會下超過幾筆
export const ORDER_CREATE_RATE_LIMIT = { limit: 5, windowMs: 10 * 60_000 }
// 訂單動作（回報匯款、取消、確認收貨等）
export const ORDER_ACTION_RATE_LIMIT = { limit: 20, windowMs: 60_000 }
// 結帳的優惠試算（換取貨方式、進結帳頁都會重算）
export const COUPON_QUOTE_RATE_LIMIT = { limit: 60, windowMs: 60_000 }
// 輸入優惠碼：限制一段時間內能試幾個不同的代碼，避免暴力猜碼；同一個代碼重算（例如換取貨方式）不計次
export const COUPON_CODE_RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 }
// 領取只送模幣的優惠碼（不同代碼另外跟結帳輸入優惠碼共用 COUPON_CODE_RATE_LIMIT 計次）：每人每個代碼只能領一次，這裡只防腳本狂打
export const COIN_REDEEM_RATE_LIMIT = { limit: 20, windowMs: 60_000 }
// 瀏覽計次與加入購物車計次（合併計算，訪客不用登入，依來源 IP 計算）：手機網路、學校、公司常有很多人共用同一個對外 IP，設寬鬆一點避免漏算真實訪客，只防單一來源狂灌
export const PAGE_VIEW_RATE_LIMIT = { limit: 300, windowMs: 60_000 }
// 修改自己的暱稱與簡介：正常人改幾次就好，防腳本狂打
export const PROFILE_UPDATE_RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 }
// 數位套件自動存進度：前端停手 1.5 秒才存，一分鐘內正常操作碰不到上限
export const KIT_PROGRESS_RATE_LIMIT = { limit: 40, windowMs: 60_000 }
// 數位套件開關公開展示頁
export const KIT_SHARE_RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 }
// 數位套件改作品名稱
export const KIT_TITLE_RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 }
// 領取節慶禮：每人每個活動只能領一次，這裡只防腳本狂打
export const FESTIVAL_GIFT_CLAIM_RATE_LIMIT = { limit: 10, windowMs: 10 * 60_000 }
// 洞洞樂戳洞：次數與每人上限另在交易裡檢查，這裡只防腳本狂打（連戳幾洞的正常玩法碰不到）
export const POKE_RATE_LIMIT = { limit: 30, windowMs: 60_000 }

function throwTooManyRequests(event: H3Event, retryAfterMs: number): never {
    const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
    setResponseHeader(event, 'Retry-After', retryAfterSeconds)
    throw createError({ statusCode: 429, message: `操作太頻繁，請 ${retryAfterSeconds} 秒後再試` })
}

// 產生一個頻率限制檢查：超過時回 429 並帶 Retry-After
export function createRateLimitGuard(options: { limit: number, windowMs: number }) {
    const limiter = createRateLimiter(options)
    return (event: H3Event, key: string) => {
        const { allowed, retryAfterMs } = limiter.hit(key)
        if (!allowed) throwTooManyRequests(event, retryAfterMs)
    }
}

// 只計不同值的頻率限制檢查（猜碼防護）
export function createDistinctRateLimitGuard(options: { limit: number, windowMs: number }) {
    const limiter = createDistinctRateLimiter(options)
    return (event: H3Event, key: string, value: string) => {
        const { allowed, retryAfterMs } = limiter.hit(key, value)
        if (!allowed) throwTooManyRequests(event, retryAfterMs)
    }
}

export const enforceFavoriteRateLimit = createRateLimitGuard(FAVORITE_RATE_LIMIT)
export const enforceOrderCreateRateLimit = createRateLimitGuard(ORDER_CREATE_RATE_LIMIT)
export const enforceOrderActionRateLimit = createRateLimitGuard(ORDER_ACTION_RATE_LIMIT)
export const enforceCouponQuoteRateLimit = createRateLimitGuard(COUPON_QUOTE_RATE_LIMIT)
export const enforceCouponCodeRateLimit = createDistinctRateLimitGuard(COUPON_CODE_RATE_LIMIT)
export const enforceCoinRedeemRateLimit = createRateLimitGuard(COIN_REDEEM_RATE_LIMIT)
export const enforcePageViewRateLimit = createRateLimitGuard(PAGE_VIEW_RATE_LIMIT)
export const enforceProfileUpdateRateLimit = createRateLimitGuard(PROFILE_UPDATE_RATE_LIMIT)
export const enforceKitProgressRateLimit = createRateLimitGuard(KIT_PROGRESS_RATE_LIMIT)
export const enforceKitShareRateLimit = createRateLimitGuard(KIT_SHARE_RATE_LIMIT)
export const enforceKitTitleRateLimit = createRateLimitGuard(KIT_TITLE_RATE_LIMIT)
export const enforceFestivalGiftClaimRateLimit = createRateLimitGuard(FESTIVAL_GIFT_CLAIM_RATE_LIMIT)
export const enforcePokeRateLimit = createRateLimitGuard(POKE_RATE_LIMIT)
