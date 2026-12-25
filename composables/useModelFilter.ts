import { enumToArray } from "~/utils/enumToArray"
import { ModelType, type Model } from "~/types/model"
import { filterModelsByCriteria, presentOptions, excludeOptions } from "~/utils/modelFilter"
import { readQueryOption, readQueryText } from "~/utils/queryState"

export default (
  models: Ref<Model[]> | ComputedRef<Model[]>,
  //query：篩選條件同步到網址（回上一頁保留、可分享連結）；同一頁有多組篩選時用 prefix 區分參數名稱
  config?: { optionsSource?: 'all' | 'models'; excludeTypeOptions?: string[]; query?: { prefix?: string } }
) => {
  //品牌、比例、題材清單後台可設定（useModelOptions），類型仍是程式內建的 enum
  const { brandOptions: allBrandOptions, scaleOptions: allScaleOptions, themeOptions: allThemeOptions } = useModelOptions()
  const allTypeOptions = enumToArray(ModelType)
  const optionsSource = config?.optionsSource ?? 'all'
  const excludeTypeOptions = config?.excludeTypeOptions ?? []

  const { filterModelsByKeyword } = useModelKeywordFilter()

  const selectedBrand = ref('')
  const selectedScale = ref('')
  const selectedType = ref('')
  const selectedTheme = ref('')
  const selectedKeyword = ref('')

  if (config?.query) {
    const prefix = config.query.prefix ?? ''
    //網址的值只接受該欄位既有的選項（類型另外排除不開放篩選的選項），關鍵字限制長度
    //選項清單用函式傳入，每次還原時讀最新的清單（後台可設定）
    const optionField = (state: Ref<string>, allowed: () => string[]) => ({
      state, defaultValue: '', fromQuery: (raw: any) => readQueryOption(raw, allowed()), toQuery: (value: string) => value,
    })
    useQuerySync({
      [`${prefix}brand`]: optionField(selectedBrand, () => allBrandOptions.value),
      [`${prefix}type`]: optionField(selectedType, () => excludeOptions(allTypeOptions, excludeTypeOptions)),
      [`${prefix}scale`]: optionField(selectedScale, () => allScaleOptions.value),
      [`${prefix}theme`]: optionField(selectedTheme, () => allThemeOptions.value),
      [`${prefix}keyword`]: { state: selectedKeyword, defaultValue: '', fromQuery: (raw: any) => readQueryText(raw), toQuery: (value: string) => value.trim() ? value : undefined },
    })
  }

  const brandOptions = computed(() =>
    optionsSource === 'models' ? presentOptions(models.value, 'brand', allBrandOptions.value) : allBrandOptions.value
  )
  const scaleOptions = computed(() =>
    optionsSource === 'models' ? presentOptions(models.value, 'scale', allScaleOptions.value) : allScaleOptions.value
  )
  const typeOptions = computed(() => {
    const base = optionsSource === 'models' ? presentOptions(models.value, 'type', allTypeOptions) : allTypeOptions
    return excludeOptions(base, excludeTypeOptions)
  })
  const themeOptions = computed(() =>
    optionsSource === 'models' ? presentOptions(models.value, 'theme', allThemeOptions.value) : allThemeOptions.value
  )

  const filteredModels = computed<Model[]>(() => {
    const byCriteria = filterModelsByCriteria(models.value, {
      brand: selectedBrand.value,
      type: selectedType.value,
      scale: selectedScale.value,
      theme: selectedTheme.value,
    })
    return filterModelsByKeyword(byCriteria, selectedKeyword.value)
  })

  function reSetFilter() {
    selectedBrand.value = ''
    selectedScale.value = ''
    selectedType.value = ''
    selectedTheme.value = ''
    selectedKeyword.value = ''
  }

  return {
    //data
    brandOptions,
    scaleOptions,
    typeOptions,
    themeOptions,
    selectedBrand,
    selectedScale,
    selectedType,
    selectedTheme,
    selectedKeyword,
    filteredModels,
    //methods
    reSetFilter,
  }
}
