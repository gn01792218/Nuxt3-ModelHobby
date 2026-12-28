import { useMyModelStore } from "~/store/useMyModelStore"

// 購買紀錄的單件成本（購買單價＋追加金額，換算台幣、未取整）：上架彈窗的售價提示、批次上架／批次編輯的售價規則、賣出商品的毛利共用
// 商品 API 不帶進價，一律從 store 的 myModelList（站長完整版）依購買紀錄 id 取；沒有任何成本回傳 null
export default () => {
  const { myModelList } = storeToRefs(useMyModelStore())
  const { getUnitCostTWD, getUnitCostItems } = useProfit()

  const purchaseInfoById = computed(() => new Map(
    myModelList.value.flatMap(model => model.purchase_infos ?? []).map(info => [info.id, info])
  ))

  function getPurchaseUnitPriceTWD(purchaseInfoId: number): number | null {
    const purchaseInfo = purchaseInfoById.value.get(purchaseInfoId)
    if (!purchaseInfo) return null
    const cost = getUnitCostTWD(purchaseInfo)
    return cost > 0 ? cost : null
  }

  // 單件成本的組成（購買單價＋各筆追加金額，帶名稱、換算台幣）；找不到購買紀錄回傳空陣列
  function getPurchaseCostItems(purchaseInfoId: number) {
    const purchaseInfo = purchaseInfoById.value.get(purchaseInfoId)
    return purchaseInfo ? getUnitCostItems(purchaseInfo) : []
  }

  return {
    getPurchaseUnitPriceTWD,
    getPurchaseCostItems,
  }
}
