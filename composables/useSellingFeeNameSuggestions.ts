import { useMyModelStore } from '~/store/useMyModelStore'
import { collectSellingFeeNames } from '~/utils/extraCostNames'

// 賣出手續費名稱的輸入建議：從 store 的 myModelList（站長完整版）收集填過的名稱，加上常見名稱，給 <datalist> 用
export default () => {
  const { myModelList } = storeToRefs(useMyModelStore())
  const names = computed(() => collectSellingFeeNames(myModelList.value ?? []))
  return { names }
}
