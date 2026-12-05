import { joinURL } from 'ufo'
import useMyToast from '~/composables/useMyToast'

// 分頁長時間開著期間網站重新部署時，切回分頁就檢查有沒有新版本，有的話跳通知讓使用者自己按重新整理
// Nuxt 內建只每小時檢查一次（背景分頁的計時器會被瀏覽器延後），而且要等到點連結換頁時才整頁重新載入，點下去會卡很久
// 使用者沒按的話，透過 app:manifest:update 讓 Nuxt 照內建行為在下次換頁時重新載入，不會載到已不存在的舊版程式檔
const CHECK_INTERVAL_MS = 60 * 1000

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const { sendToast } = useMyToast()
  const latestUrl = joinURL(config.app.baseURL, config.app.buildAssetsDir, 'builds/latest.json')
  let lastCheckedAt = 0
  let notified = false

  async function checkNewVersion() {
    if (notified || Date.now() - lastCheckedAt < CHECK_INTERVAL_MS) return
    lastCheckedAt = Date.now()
    //開發環境沒有 builds/latest.json，請求失敗就當作沒有新版本
    const meta = await $fetch<{ id: string, timestamp: number }>(`${latestUrl}?${Date.now()}`).catch(() => null)
    if (!meta?.id || meta.id === config.app.buildId) return
    notified = true
    await nuxtApp.callHook('app:manifest:update', meta)
    sendToast({
      id: 'new-version',
      title: '網站已更新',
      description: '重新整理後即可使用最新版本，換頁也會比較順暢',
      icon: 'i-heroicons-arrow-path',
      color: 'primary',
      timeout: 0,
      actions: [{ label: '重新整理', click: () => reloadNuxtApp() }],
    })
  }

  onNuxtReady(() => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkNewVersion()
    })
  })
})
