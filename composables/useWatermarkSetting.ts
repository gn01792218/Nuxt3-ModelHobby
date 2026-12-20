import useWatermarkAPI from "~/composables/api/useWatermarkAPI"
import type { WatermarkSetting } from "~/types/watermark"
import { isWatermarkReady, normalizeWatermarkSetting } from "~/utils/watermark"

// 浮水印設定：各上傳表單與後台設定頁共用同一份，限 owner；設定頁儲存後呼叫 setSetting 更新，其他地方不用重抓
export default () => {
  const setting = useState<WatermarkSetting | null>('watermark-setting', () => null)
  const { getWatermarkSetting } = useWatermarkAPI()
  let pending: Promise<void> | null = null

  async function loadSetting(force = false) {
    if (setting.value && !force) return
    pending ??= getWatermarkSetting().then((saved) => {
      if (saved) setting.value = normalizeWatermarkSetting(saved)
    }).finally(() => { pending = null })
    await pending
  }

  function setSetting(saved: WatermarkSetting) {
    setting.value = normalizeWatermarkSetting(saved)
  }

  const ready = computed(() => isWatermarkReady(setting.value))

  return { setting, ready, loadSetting, setSetting }
}
