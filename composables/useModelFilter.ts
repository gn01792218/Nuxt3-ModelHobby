import { enumToArray } from "~/utils/enumToArray"
import { ModelBrand, ModelScale, ModelType, ModelTheme, type Model } from "~/types/model"
import { filterModelsByCriteria, presentOptions, excludeOptions } from "~/utils/modelFilter"
import { readQueryOption, readQueryText } from "~/utils/queryState"

export default (
  models: Ref<Model[]> | ComputedRef<Model[]>,
  //query：篩選條件同步到網址（回上一頁保留、可分享連結）；同一頁有多組篩選時用 prefix 區分參數名稱
  config?: { optionsSource?: 'enum' | 'models'; excludeTypeOptions?: string[]; query?: { prefix?: string } }
) => {
  const allBrandOptions = enumToArray(ModelBrand)
  const allScaleOptions = enumToArray(ModelScale)
  const allTypeOptions = enumToArray(ModelType)
  const allThemeOptions = enumToArray(ModelTheme)
  const optionsSource = config?.optionsSource ?? 'enum'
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
    const optionField = (state: Ref<string>, allowed: string[]) => ({
      state, defaultValue: '', fromQuery: (raw: any) => readQueryOption(raw, allowed), toQuery: (value: string) => value,
    })
    useQuerySync({
      [`${prefix}brand`]: optionField(selectedBrand, allBrandOptions),
      [`${prefix}type`]: optionField(selectedType, excludeOptions(allTypeOptions, excludeTypeOptions)),
      [`${prefix}scale`]: optionField(selectedScale, allScaleOptions),
      [`${prefix}theme`]: optionField(selectedTheme, allThemeOptions),
      [`${prefix}keyword`]: { state: selectedKeyword, defaultValue: '', fromQuery: (raw: any) => readQueryText(raw), toQuery: (value: string) => value.trim() ? value : undefined },
    })
  }

  const brandOptions = computed(() =>
    optionsSource === 'models' ? presentOptions(models.value, 'brand', allBrandOptions) : allBrandOptions
  )
  const scaleOptions = computed(() =>
    optionsSource === 'models' ? presentOptions(models.value, 'scale', allScaleOptions) : allScaleOptions
  )
  const typeOptions = computed(() => {
    const base = optionsSource === 'models' ? presentOptions(models.value, 'type', allTypeOptions) : allTypeOptions
    return excludeOptions(base, excludeTypeOptions)
  })
  const themeOptions = computed(() =>
    optionsSource === 'models' ? presentOptions(models.value, 'theme', allThemeOptions) : allThemeOptions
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
