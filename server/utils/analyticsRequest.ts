import type { H3Event } from 'h3'
import { enforcePageViewRateLimit } from '@/server/utils/memberRateLimit'
import { isBotUserAgent } from '~/utils/pageView'

// 瀏覽統計計次 API（公開、不用登入）的共用流程，規則見 docs/analytics.md：
// 不快取 → 機器人直接略過（不佔頻率額度）→ 依來源 IP 限制頻率 → 白名單解析 body，格式不對靜默略過 → 寫入，失敗只記 log
// 一律回 { ok: true }，不透露略過的原因
export async function handleAnalyticsWrite<T>(event: H3Event, parse: (body: unknown) => T | null, write: (input: T) => Promise<unknown>) {
    setResponseHeader(event, 'Cache-Control', 'no-store')
    if (isBotUserAgent(getRequestHeader(event, 'user-agent'))) return { ok: true }
    enforcePageViewRateLimit(event, getClientIp(event))
    const input = parse(await readBody(event).catch(() => null))
    if (!input) return { ok: true }
    try {
        await write(input)
    } catch (error) {
        //計次失敗不影響瀏覽與購物，只記錄在伺服器
        console.error('analytics write failed', event.path, error)
    }
    return { ok: true }
}

// 來源 IP：Netlify 提供的實際連線 IP 優先，其次 X-Forwarded-For；只用在記憶體頻率限制，不寫入資料庫
export function getClientIp(event: H3Event): string {
    return getRequestHeader(event, 'x-nf-client-connection-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown'
}
