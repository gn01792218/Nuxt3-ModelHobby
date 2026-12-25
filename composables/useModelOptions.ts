import useModelOptionAPI from "~/composables/api/useModelOptionAPI"
import { buildModelOptionLists, emptyModelOptionLists, type ModelOptionAdminData, type ModelOptionKind, type ModelOptionLists } from "~/utils/modelOption"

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

  async function refreshModelOptions() {
    const saved = await getModelOptionLists()
    if (saved) lists.value = saved
  }

  return { lists, options, brandOptions, scaleOptions, themeOptions, optionsOf, setLists, setFromAdminData, refreshModelOptions }
}
