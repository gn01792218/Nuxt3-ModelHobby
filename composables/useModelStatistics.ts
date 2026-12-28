import { ModelStatus, type Model } from "~/types/model";
import { isInStatus, getPurchaseInfosByStatus } from "~/utils/modelStatus";
import useExchange from "./useExchange";
import useProfit from "./useProfit";

export default () => {
  const { toTWD } = useExchange();
  const { getModelSoldProfit, getUnitCostTWD } = useProfit();

  // 總花費：只算尚未賣出的購買紀錄（單件成本含追加金額，乘上數量），四捨五入
  function getTotalCost(models: Model[]) {
    let total = 0
    models.forEach(model => model.purchase_infos?.forEach(info => {
      if (!isInStatus(info, ModelStatus.已賣出)) total += getUnitCostTWD(info) * info.amount
    }))
    return Math.round(total)
  }
  // 已賣出金額：只算已賣出的購買紀錄（售價乘上數量）
  function getSoldAmount(models: Model[]) {
    let total = 0
    models.forEach(model => getPurchaseInfosByStatus(model, ModelStatus.已賣出).forEach(info => {
      total += toTWD(info.sellingCurrency, info.sellingPrice, info.amount, info.sellingExchangeRate)
    }))
    return total
  }
  // 已賣出毛利總和：算不出毛利的模型以 0 計
  function getTotalSoldProfit(models: Model[]) {
    return Math.round(models.reduce((total, model) => total + (getModelSoldProfit(model) ?? 0), 0))
  }

  return {
    //methods
    getTotalCost,
    getSoldAmount,
    getTotalSoldProfit,
  };
};
