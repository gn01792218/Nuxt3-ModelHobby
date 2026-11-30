import useShopAPI from "./api/useShopAPI"
import type { ListingTemplate, ListingTemplateRequest } from "~/types/shop"

// 商品描述常用訊息範本：上架管理頁與上架彈窗共用同一份清單，任一處新增/編輯後另一處立即更新
export default () => {
  const templates = useState<ListingTemplate[]>('listing-templates', () => [])
  const loaded = useState<boolean>('listing-templates-loaded', () => false)
  const { getListingTemplates, addListingTemplate, updateListingTemplate, deleteListingTemplate } = useShopAPI()

  async function loadTemplates(force = false) {
    if (loaded.value && !force) return
    templates.value = await getListingTemplates()
    loaded.value = true
  }

  // 有 id 為編輯、沒有為新增；回傳儲存後的範本，失敗回傳 null（錯誤訊息由 API 層 toast）
  async function saveTemplate(payload: ListingTemplateRequest, id?: number) {
    const saved = id ? await updateListingTemplate(id, payload) : await addListingTemplate(payload)
    if (!saved) return null
    if (id) replaceItemById(templates.value, saved)
    else templates.value.push(saved)
    return saved
  }

  async function removeTemplate(id: number) {
    const result = await deleteListingTemplate(id)
    if (!result) return false
    templates.value = templates.value.filter(template => template.id !== id)
    return true
  }

  return {
    templates,
    loadTemplates,
    saveTemplate,
    removeTemplate,
  }
}
