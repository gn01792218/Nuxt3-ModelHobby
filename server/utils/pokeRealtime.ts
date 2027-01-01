import { POKE_REALTIME_EVENT, POKE_REALTIME_TOPIC } from '~/utils/pokeGame'

// 洞洞樂盤面變動時，透過 Supabase Realtime 的 Broadcast REST API 通知開著洞洞樂頁的人重讀盤面
// 只送「變了」這個通知、不帶任何盤面內容（公開頻道任何人都能收也能發，前端收到後一律重讀正式 API）
// 用公開的 anon key 即可；最多等 BROADCAST_TIMEOUT_MS，失敗只記 log，不影響戳洞或站長操作（其他人靠保底重讀跟上）
const BROADCAST_TIMEOUT_MS = 1500

export async function broadcastPokeBoardChanged() {
    const { url, key } = (useRuntimeConfig().public.supabase ?? {}) as { url?: string, key?: string }
    if (!url || !key) return
    try {
        const response = await fetch(`${url}/realtime/v1/api/broadcast`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
            body: JSON.stringify({ messages: [{ topic: POKE_REALTIME_TOPIC, event: POKE_REALTIME_EVENT, payload: {} }] }),
            signal: AbortSignal.timeout(BROADCAST_TIMEOUT_MS),
        })
        if (!response.ok) console.error('[pokeRealtime] 廣播失敗', response.status)
    } catch (error) {
        console.error('[pokeRealtime] 廣播失敗', error)
    }
}
