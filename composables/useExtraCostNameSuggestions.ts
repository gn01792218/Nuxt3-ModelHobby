import { useMyModelStore } from '~/store/useMyModelStore'
import { collectExtraCostNames } from '~/utils/extraCostNames'

// 追加金額名稱的輸入建議：從 store 的 myModelList（站長完整版）收集填過的名稱，給 <datalist> 用
export default () => {
  const { myModelList } = storeToRefs(useMyModelStore())
  const names = computed(() => collectExtraCostNames(myModelList.value ?? []))
  return { names }
}
