import useShopAPI from "./api/useShopAPI"
import type { ModelStatus } from "~/types/model"
import type { ListingConditionText } from "~/types/shop"

// 商品狀況文字（各可上架狀態一段）：上架基礎設置與上架彈窗共用同一份資料
export default () => {
  const conditionTexts = useState<ListingConditionText[]>('listing-condition-texts', () => [])
  const loaded = useState<boolean>('listing-condition-texts-loaded', () => false)
  const { getConditionTexts, updateConditionText } = useShopAPI()

  async function loadConditionTexts(force = false) {
    if (loaded.value && !force) return
    conditionTexts.value = await getConditionTexts()
    loaded.value = true
  }

  function getConditionText(status: ModelStatus): string {
    return conditionTexts.value.find(item => item.status === status)?.content ?? ''
  }

  // 儲存單一狀態，內容空白時後端會刪除該狀態的設定；失敗回傳 false（錯誤訊息由 API 層 toast）
  async function saveConditionText(status: ModelStatus, content: string) {
    const saved = await updateConditionText(status, content)
    if (!saved) return false
    conditionTexts.value = [
      ...conditionTexts.value.filter(item => item.status !== status),
      ...(saved.content ? [saved] : []),
    ]
    return true
  }

  return {
    conditionTexts,
    loadConditionTexts,
    getConditionText,
    saveConditionText,
  }
}
