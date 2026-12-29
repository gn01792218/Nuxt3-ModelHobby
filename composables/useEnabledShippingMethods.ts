import useShopAPI from '~/composables/api/useShopAPI'
import { ALL_SHIPPING_METHODS, ShippingMethod } from '~/data/shop'

// 前台顯示用的「站長啟用的取貨方式」（商品頁、購物車、運費表）：共用 useShippingFeeTable 的資料（SSR、同 key）
// 運費表載入失敗時當作全部啟用，只影響說明文字；能不能選以結帳頁重抓的資料與 server 下單檢查為準
export default function useEnabledShippingMethods() {
  const { useShippingFeeTable } = useShopAPI()
  const { data: feeTable, pending } = useShippingFeeTable()
  const enabledMethods = computed(() => feeTable.value ? getEnabledShippingMethods(feeTable.value) : ALL_SHIPPING_METHODS)
  const meetupEnabled = computed(() => enabledMethods.value.includes(ShippingMethod.面交))
  return { feeTable, pending, enabledMethods, meetupEnabled }
}
