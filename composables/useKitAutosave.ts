import type { KitProgress } from '~/types/digitalKit'
import { cloneKitProgress, getKitSaveStoppedText, isKitSaveRetryable, type KitSaveResult } from '~/utils/digitalKit'

const SAVE_DELAY_MS = 1500
const RETRY_DELAY_MS = 10_000

// 數位套件進度的自動儲存：停手 SAVE_DELAY_MS 才存一次（同時間只送一個請求，送出中又有變動就等它回來再存最新的）
// 網路或伺服器錯誤時顯示狀態並稍後重試；禮物被收回、登入過期這類重試也不會成功的錯誤就停止自動存檔，stoppedText 說明原因
// flush 會等到目前的變動都存完（例如開公開展示頁前）；離開頁面時把還沒存的送出，關閉分頁前有未存的變動會先提醒
export function useKitAutosave<T>(save: (progress: KitProgress) => Promise<KitSaveResult<T>>, onSaved?: (result: T) => void) {
    const status = ref<'idle' | 'saving' | 'saved' | 'error' | 'stopped'>('idle')
    const stoppedText = ref('')
    let pending: KitProgress | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let running: Promise<boolean> | null = null
    let disposed = false

    function clearTimer() {
        if (timer) clearTimeout(timer)
        timer = null
    }

    async function send(): Promise<boolean> {
        const progress = pending
        if (!progress || status.value === 'stopped') return true
        pending = null
        status.value = 'saving'
        const result = await save(progress)
        if (!('data' in result)) {
            if (!isKitSaveRetryable(result.failedStatus)) {
                //重試也不會成功：停下來，不再送請求、也不再於關閉分頁時提醒
                pending = null
                stoppedText.value = getKitSaveStoppedText(result.failedStatus)
                status.value = 'stopped'
                return true
            }
            //沒有更新的變動時重送這一份
            pending ??= progress
            status.value = 'error'
            return false
        }
        onSaved?.(result.data)
        status.value = pending ? 'saving' : 'saved'
        return true
    }

    async function flush() {
        clearTimer()
        while (running) await running
        while (pending) {
            running = send()
            const ok = await running
            running = null
            if (!ok) {
                if (!disposed) timer = setTimeout(flush, RETRY_DELAY_MS)
                return
            }
        }
    }

    function schedule(progress: KitProgress) {
        if (status.value === 'stopped') return
        pending = cloneKitProgress(progress)
        clearTimer()
        timer = setTimeout(flush, SAVE_DELAY_MS)
    }

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
        if (!pending && !running) return
        event.preventDefault()
        event.returnValue = ''
    }
    onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
    onBeforeUnmount(() => {
        window.removeEventListener('beforeunload', warnBeforeUnload)
        disposed = true
        if (pending) void flush()
        else clearTimer()
    })

    return { status, stoppedText, schedule, flush }
}
