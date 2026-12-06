import useShopAPI from "~/composables/api/useShopAPI"
import type { ShopeeExportSetting } from "~/types/shop"
import { normalizeShopeeExportSetting } from "~/utils/shopeeExport"

// 蝦皮匯出設定（含蝦皮售價的加價規則）：上架管理的列表、上架/批次上架彈窗、匯出彈窗共用同一份，限 owner
// 設定彈窗儲存後呼叫 setSetting 更新，其他地方不用重抓
export function useShopeeExportSetting() {
  const setting = useState<ShopeeExportSetting | null>('shopee-export-setting', () => null)
  const { getShopeeExportSetting } = useShopAPI()
  let pending: Promise<void> | null = null

  // 沒載入過才抓；force 用於需要確保拿到最新設定的地方（例如匯出前）
  async function loadSetting(force = false) {
    if (setting.value && !force) return
    pending ??= getShopeeExportSetting().then((saved) => {
      if (saved) setting.value = normalizeShopeeExportSetting(saved)
    }).finally(() => { pending = null })
    await pending
  }

  function setSetting(saved: ShopeeExportSetting) {
    setting.value = normalizeShopeeExportSetting(saved)
  }

  const priceRule = computed(() => setting.value?.priceRule ?? null)

  return { setting, priceRule, loadSetting, setSetting }
}
