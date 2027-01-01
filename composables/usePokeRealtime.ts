import type { RealtimeChannel } from '@supabase/supabase-js'
import {
    POKE_FALLBACK_REFRESH_MS, POKE_REALTIME_EVENT, POKE_REALTIME_TOPIC, POKE_REFRESH_JITTER_MS, POKE_REFRESH_MIN_INTERVAL_MS,
} from '~/utils/pokeGame'

// 洞洞樂頁的即時更新：訂閱 Supabase Realtime 公開頻道，別人戳開洞、站長開盤或結束時收到通知就重讀盤面
// 通知只當「該重讀了」的訊號，不採用訊息內容（公開頻道任何人都能發）；隨機延遲錯開所有人同時打 API，兩次重讀至少間隔一段時間擋住洗版
// 分頁切到背景時斷線，切回來馬上重讀並重新訂閱；另外頁面在前景時每分鐘保底重讀一次（連線斷掉也不會落後太久）
export default (refresh: () => Promise<void>) => {
    if (!import.meta.client) return
    const supabase = useSupabaseClient()
    let channel: RealtimeChannel | null = null
    let pendingTimer: ReturnType<typeof setTimeout> | null = null
    let fallbackTimer: ReturnType<typeof setInterval> | null = null
    let lastRefreshAt = 0

    async function runRefresh() {
        pendingTimer = null
        lastRefreshAt = Date.now()
        await refresh()
    }

    // 已經排好一次就不再排；距離上次重讀太近時延到間隔滿了再讀
    function scheduleRefresh(jitter = true) {
        if (pendingTimer) return
        const wait = Math.max(jitter ? Math.random() * POKE_REFRESH_JITTER_MS : 0, lastRefreshAt + POKE_REFRESH_MIN_INTERVAL_MS - Date.now())
        pendingTimer = setTimeout(() => void runRefresh(), wait)
    }

    function subscribe() {
        if (channel) return
        channel = supabase.channel(POKE_REALTIME_TOPIC, { config: { broadcast: { self: false } } })
            .on('broadcast', { event: POKE_REALTIME_EVENT }, () => scheduleRefresh())
            .subscribe()
        fallbackTimer = setInterval(() => scheduleRefresh(false), POKE_FALLBACK_REFRESH_MS)
    }

    function unsubscribe() {
        if (channel) void supabase.removeChannel(channel)
        channel = null
        if (fallbackTimer) clearInterval(fallbackTimer)
        fallbackTimer = null
        if (pendingTimer) clearTimeout(pendingTimer)
        pendingTimer = null
    }

    function onVisibilityChange() {
        if (document.visibilityState === 'hidden') {
            unsubscribe()
            return
        }
        subscribe()
        scheduleRefresh(false)
    }

    onMounted(() => {
        lastRefreshAt = Date.now()
        if (document.visibilityState === 'visible') subscribe()
        document.addEventListener('visibilitychange', onVisibilityChange)
    })
    onBeforeUnmount(() => {
        document.removeEventListener('visibilitychange', onVisibilityChange)
        unsubscribe()
    })
}
