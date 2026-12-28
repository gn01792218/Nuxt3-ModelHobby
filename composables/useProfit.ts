import type { PurchaseExtraCost, PurchaseInfo } from "~/types/purchaseInfo";
import { ModelStatus, type Model } from "~/types/model";
import { getPurchaseInfosByStatus } from "~/utils/modelStatus";
import useExchange from "./useExchange";

type CostSource = Pick<PurchaseInfo, 'currency' | 'price' | 'exchangeRate' | 'extraCosts'>

export default () => {
  const { toTWD } = useExchange();

  // 追加金額（每件）換算台幣的加總，未取整；金額沒填的列以 0 計
  function getExtraCostTWD(extraCosts: PurchaseExtraCost[] | undefined) {
    return (extraCosts ?? []).reduce((total, cost) => total + toTWD(cost.currency, Number(cost.price) || 0, 1, cost.exchangeRate), 0)
  }
  // 單件成本（台幣、未取整）= 購買單價 + 追加金額；毛利、總花費、上架售價提示都用這個
  function getUnitCostTWD(purchaseInfo: CostSource) {
    return toTWD(purchaseInfo.currency, Number(purchaseInfo.price) || 0, 1, purchaseInfo.exchangeRate) + getExtraCostTWD(purchaseInfo.extraCosts)
  }
  function getProfit(purchaseInfo: PurchaseInfo, withAmount = false) {
    const unitCostTWD = getUnitCostTWD(purchaseInfo)
    if (!unitCostTWD || !purchaseInfo.sellingPrice) return null
    const amount = withAmount ? purchaseInfo.amount : 1
    const sellingPriceTWD = toTWD(purchaseInfo.sellingCurrency, purchaseInfo.sellingPrice, amount, purchaseInfo.sellingExchangeRate)!
    return Math.round(sellingPriceTWD - unitCostTWD * amount)
  }
  // 單一模型「已賣出」購買資訊（乘上數量）的毛利加總；全部算不出毛利時回傳 null
  function getModelSoldProfit(model: Model) {
    const profits = getPurchaseInfosByStatus(model, ModelStatus.已賣出)
      .map(info => getProfit(info, true))
      .filter((profit): profit is number => profit !== null)
    if (!profits.length) return null
    return profits.reduce((total, profit) => total + profit, 0)
  }
  function profitText(profit: number) {
    return profit > 0 ? `+${profit}` : `${profit}`
  }
  function profitClass(profit: number) {
    if (profit > 0) return 'text-red-500'
    if (profit < 0) return 'text-green-500'
    return ''
  }

  return {
    //methods
    getExtraCostTWD,
    getUnitCostTWD,
    getProfit,
    getModelSoldProfit,
    profitText,
    profitClass,
  };
};
