import type { PurchaseExtraCost, PurchaseInfo, PurchaseSellingFee } from "~/types/purchaseInfo";
import { ModelStatus, type Model } from "~/types/model";
import { getPurchaseInfosByStatus } from "~/utils/modelStatus";
import useExchange from "./useExchange";

type CostSource = Pick<PurchaseInfo, 'currency' | 'price' | 'exchangeRate' | 'extraCosts'>
type SellingFeeSource = { sellingCurrency: PurchaseInfo['sellingCurrency'], sellingExchangeRate?: number | null, sellingFees?: PurchaseSellingFee[] }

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
  // 單件成本的組成（台幣、未取整）：第一項是購買單價，後面依序是每筆追加金額（帶名稱）；上架畫面顯示「購買單價 1,000 ＋ 蝕刻片 250」用
  function getUnitCostItems(purchaseInfo: CostSource) {
    return [
      { name: '購買單價', amount: toTWD(purchaseInfo.currency, Number(purchaseInfo.price) || 0, 1, purchaseInfo.exchangeRate) },
      ...(purchaseInfo.extraCosts ?? []).map(cost => ({ name: cost.name, amount: toTWD(cost.currency, Number(cost.price) || 0, 1, cost.exchangeRate) })),
    ]
  }
  // 只要金額的版本：表單與卡片顯示「1,000 ＋ 250 ＝ NT$ 1,250」用
  function getUnitCostParts(purchaseInfo: CostSource) {
    return getUnitCostItems(purchaseInfo).map(item => item.amount)
  }
  // 賣出手續費（整筆總額）換算台幣的加總，未取整；幣種與匯率跟賣出價相同，金額沒填的列以 0 計
  function getSellingFeeTWD(source: SellingFeeSource) {
    return (source.sellingFees ?? []).reduce((total, fee) => total + toTWD(source.sellingCurrency, Number(fee.price) || 0, 1, source.sellingExchangeRate), 0)
  }
  // 毛利 = 賣出總額 − 手續費 − 成本；withAmount 為 false 時算單件（手續費是整筆總額，依數量平均分攤）
  function getProfit(purchaseInfo: PurchaseInfo, withAmount = false) {
    const unitCostTWD = getUnitCostTWD(purchaseInfo)
    if (!unitCostTWD || !purchaseInfo.sellingPrice) return null
    const amount = withAmount ? purchaseInfo.amount : 1
    const sellingPriceTWD = toTWD(purchaseInfo.sellingCurrency, purchaseInfo.sellingPrice, amount, purchaseInfo.sellingExchangeRate)!
    const feeTWD = getSellingFeeTWD(purchaseInfo) * amount / (purchaseInfo.amount || 1)
    return Math.round(sellingPriceTWD - feeTWD - unitCostTWD * amount)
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
  // 毛利顏色：賺用紅（acent）、賠用綠（olive）；tone 依底色選色階，對比度都達 4.5:1
  // page：頁面固定深色底（預設）；modal：彈窗跟著淺色/深色模式；light：固定淺色底（例如後台淺藍底的模型卡片）
  function profitClass(profit: number, tone: 'page' | 'modal' | 'light' = 'page') {
    if (profit > 0) return { page: 'text-acent-300', modal: 'text-acent-700 dark:text-acent-300', light: 'text-acent-700' }[tone]
    if (profit < 0) return { page: 'text-olive-300', modal: 'text-olive-700 dark:text-olive-300', light: 'text-olive-700' }[tone]
    return ''
  }

  return {
    //methods
    getExtraCostTWD,
    getUnitCostTWD,
    getUnitCostItems,
    getUnitCostParts,
    getSellingFeeTWD,
    getProfit,
    getModelSoldProfit,
    profitText,
    profitClass,
  };
};
