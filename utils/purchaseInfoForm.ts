import { Currency, Ecommerce, ModelStatus } from '~/types/model'
import type { PurchaseExtraCost, PurchaseInfo, PurchaseInfoForm } from '~/types/purchaseInfo'

// 新增購買紀錄的初始值（新增模型、新增購買紀錄共用），每次回傳新物件
export function createEmptyPurchaseInfoForm(): PurchaseInfoForm {
  return {
    status: ModelStatus.未入庫,
    e_commerce_name: Ecommerce.淘寶,
    currency: Currency.RMB,
    price: 0,
    exchangeRate: null,
    sellingPrice: 0,
    sellingCurrency: Currency.TW,
    sellingExchangeRate: null,
    amount: 1,
    extraCosts: [],
  }
}

// 新增一筆追加金額的初始值（預設台幣、金額待填）
export function createEmptyExtraCost(): PurchaseExtraCost {
  return { name: '', price: null, currency: Currency.TW, exchangeRate: null, date: null }
}

// 修改購買紀錄的表單複本：追加金額逐筆複製，編輯時不會改到原本的資料
export function toPurchaseInfoForm(source: PurchaseInfo): PurchaseInfoForm {
  return { ...source, extraCosts: (source.extraCosts ?? []).map(cost => ({ ...cost })) }
}
