import { Currency, ModelStatus, type Model } from '~/types/model'
import type { PurchaseInfo } from '~/types/purchaseInfo'
import type { ModelFinishInfo } from '~/types/finishInfo'

// 「我的模型」各種狀態組合的假資料，每個模型代表一種情境
let purchaseInfoId = 0
function info(status: ModelStatus, overrides: Partial<PurchaseInfo> = {}): PurchaseInfo {
  return {
    id: ++purchaseInfoId,
    status,
    currency: Currency.TW,
    price: 0,
    sellingCurrency: Currency.TW,
    sellingPrice: 0,
    amount: 1,
    ...overrides,
  } as PurchaseInfo
}
function finished(): ModelFinishInfo[] {
  return [{ gallery: ['finish.jpg'], finished_date: new Date('2026-11-01') } as ModelFinishInfo]
}
function model(id: number, name_zh: string, purchase_infos: PurchaseInfo[], finish_infos: ModelFinishInfo[] = []): Model {
  return { id, name_zh, purchase_infos, finish_infos } as Model
}

// 單筆未入庫
export const unStockIn = model(1, '虎式戰車', [
  info(ModelStatus.未入庫, { price: 500 }),
])
// 單筆未組裝、數量 2、人民幣預設匯率（100 × 4.5 × 2 = 900）
export const unFinished = model(2, '豹式戰車', [
  info(ModelStatus.未組裝, { currency: Currency.RMB, price: 100, amount: 2 }),
])
// 同款買 3 個拆成三筆：已組裝、已賣出（+200）、未組裝，有完成照
export const mixed = model(3, '零式戰鬥機', [
  info(ModelStatus.已組裝, { price: 800 }),
  info(ModelStatus.已賣出, { price: 800, sellingPrice: 1000 }),
  info(ModelStatus.未組裝, { price: 800 }),
], finished())
// 已賣出 2 個、自訂匯率賠錢（800×2 − 200×4.4×2 = −160）
export const soldAtLoss = model(4, '鋼彈', [
  info(ModelStatus.已賣出, { currency: Currency.RMB, price: 200, exchangeRate: 4.4, sellingPrice: 800, amount: 2 }),
])
// 全部是完成品：不在任何頁籤，但有完成照會被展示
export const allCompleted = model(5, '大和號', [
  info(ModelStatus.完成品, { price: 1200 }),
], finished())
// 已賣出但沒填售價：算不出毛利
export const soldWithoutPrice = model(6, '雪曼戰車', [
  info(ModelStatus.已賣出, { price: 600 }),
])
// 購買資訊全刪光：不在任何頁籤、件數 0
export const noPurchaseInfo = model(7, '噴火戰鬥機', [])
// 未入庫與未組裝各一筆：未組裝頁籤卡片分兩行如實顯示
export const unStockInAndUnFinished = model(8, '四號戰車', [
  info(ModelStatus.未入庫, { price: 300 }),
  info(ModelStatus.未組裝, { price: 300 }),
])

export const myModels: Model[] = [unStockIn, unFinished, mixed, soldAtLoss, allCompleted, soldWithoutPrice, noPurchaseInfo, unStockInAndUnFinished]
