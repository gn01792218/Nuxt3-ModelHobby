import { useMyModelStore } from "~/store/useMyModelStore"

// 購買紀錄的單件購買價格（換算台幣、未取整）：上架彈窗的售價提示與批次上架的售價規則共用
// 商品 API 不帶進價，一律從 store 的 myModelList（站長完整版）依購買紀錄 id 取；沒有進價回傳 null
export default () => {
  const { myModelList } = storeToRefs(useMyModelStore())
  const { toTWD } = useExchange()

  const purchaseInfoById = computed(() => new Map(
    myModelList.value.flatMap(model => model.purchase_infos ?? []).map(info => [info.id, info])
  ))

  function getPurchaseUnitPriceTWD(purchaseInfoId: number): number | null {
    const purchaseInfo = purchaseInfoById.value.get(purchaseInfoId)
    if (!purchaseInfo?.price) return null
    return toTWD(purchaseInfo.currency, purchaseInfo.price, 1, purchaseInfo.exchangeRate) ?? null
  }

  return {
    getPurchaseUnitPriceTWD,
  }
}
