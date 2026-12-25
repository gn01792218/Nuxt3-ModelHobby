import { Currency, Ecommerce, ModelStatus } from '~/types/model'
import type { PurchaseInfoForm } from '~/types/purchaseInfo'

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
  }
}
