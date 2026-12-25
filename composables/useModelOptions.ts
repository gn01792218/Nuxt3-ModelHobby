import useModelOptionAPI from "~/composables/api/useModelOptionAPI"
import { buildModelOptionLists, emptyModelOptionLists, getUnknownModelOptionFixes, type ModelOptionAdminData, type ModelOptionKind, type ModelOptionLists } from "~/utils/modelOption"

// 品牌、比例、題材的下拉選單清單：全站共用同一份，由 plugins/model-options.ts 在畫面產生前載入（SSR 時一併輸出，瀏覽器端不用重抓）
// 後台設定頁異動後呼叫 setFromAdminData 更新，其他頁面不用重抓；載入失敗時只有系統保留選項
export default () => {
  const lists = useState<ModelOptionLists | null>('model-option-lists', () => null)
  const { getModelOptionLists } = useModelOptionAPI()

  const options = computed(() => lists.value ?? emptyModelOptionLists())
  const brandOptions = computed(() => options.value.brand)
  const scaleOptions = computed(() => options.value.scale)
  const themeOptions = computed(() => options.value.theme)

  function optionsOf(kind: ModelOptionKind) {
    return options.value[kind]
  }

  function setLists(value: ModelOptionLists) {
    lists.value = value
  }

  // 後台清單已依排序排好，直接轉成下拉選單清單
  function setFromAdminData(data: ModelOptionAdminData) {
    lists.value = buildModelOptionLists(data.items.map((item, index) => ({ id: item.id, kind: item.kind, name: item.name, sortOrder: index })))
  }

  // 背景重新載入：失敗時不跳通知，維持原本的清單
  async function refreshModelOptions() {
    const saved = await getModelOptionLists(true)
    if (saved) lists.value = saved
  }

  // 模型表單送出失敗後呼叫（可能是選項剛被改名或刪除）：重新載入清單，表單裡已不在清單的值換回預設，讓使用者看出要重選哪個欄位
  async function reloadAndFixModelOptions(form: Partial<Record<ModelOptionKind, string | null | undefined>>) {
    await refreshModelOptions()
    if (lists.value) Object.assign(form, getUnknownModelOptionFixes(lists.value, form))
  }

  return { lists, brandOptions, scaleOptions, themeOptions, optionsOf, setLists, setFromAdminData, refreshModelOptions, reloadAndFixModelOptions }
}
