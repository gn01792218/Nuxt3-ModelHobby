import { ModelStatus, type Model } from "~/types/model";
import { isInStatus, getPurchaseInfosByStatus } from "~/utils/modelStatus";
import useExchange from "./useExchange";
import useProfit from "./useProfit";
import useDate from "./useDate";

export default () => {
  const { toTWD } = useExchange();
  const { getModelSoldProfit, getUnitCostTWD, getSellingFeeTWD } = useProfit();
  const { isThisMoth } = useDate();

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
  // 已賣出的手續費合計（台幣、四捨五入）：手續費是整筆總額，不乘數量
  function getTotalSellingFees(models: Model[]) {
    let total = 0
    models.forEach(model => getPurchaseInfosByStatus(model, ModelStatus.已賣出).forEach(info => {
      total += getSellingFeeTWD(info)
    }))
    return Math.round(total)
  }
  // 已賣出毛利總和：算不出毛利的模型以 0 計
  function getTotalSoldProfit(models: Model[]) {
    return Math.round(models.reduce((total, model) => total + (getModelSoldProfit(model) ?? 0), 0))
  }

  // 某個月的購買花費（台幣、未取整，乘上數量）：購買單價依購買紀錄的購買日期歸月；追加金額依各自的日期歸月，沒填日期時跟著購買紀錄的購買日期
  function getMonthlyPurchaseCost(models: Model[], targetDate: string | Date) {
    const inMonth = (date: string | Date | null | undefined) => !!date && isThisMoth(date, targetDate)
    let total = 0
    models.forEach(model => model.purchase_infos?.forEach(info => {
      if (inMonth(info.purchase_date)) total += toTWD(info.currency, Number(info.price) || 0, info.amount, info.exchangeRate)
      info.extraCosts?.forEach(cost => {
        if (inMonth(cost.date ?? info.purchase_date)) total += toTWD(cost.currency, Number(cost.price) || 0, info.amount, cost.exchangeRate)
      })
    }))
    return total
  }

  return {
    //methods
    getTotalCost,
    getMonthlyPurchaseCost,
    getSoldAmount,
    getTotalSellingFees,
    getTotalSoldProfit,
  };
};
