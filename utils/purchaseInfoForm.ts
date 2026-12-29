import { Currency, Ecommerce, ModelStatus } from '~/types/model'
import type { PurchaseExtraCost, PurchaseInfo, PurchaseInfoForm, PurchaseSellingFee } from '~/types/purchaseInfo'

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
    purchase_date: new Date(), //新增時通常是剛買的，預設今天，可再改或清除
    extraCosts: [],
    sellingFees: [],
    sellingNote: null,
  }
}

// 新增一筆追加金額的初始值（預設台幣、日期今天、金額待填）
export function createEmptyExtraCost(): PurchaseExtraCost {
  return { name: '', price: null, currency: Currency.TW, exchangeRate: null, date: new Date() }
}

// 新增一筆賣出手續費的初始值（金額待填，幣種跟賣出價相同）
export function createEmptySellingFee(): PurchaseSellingFee {
  return { name: '', price: null }
}

// 修改購買紀錄的表單複本：追加金額與手續費逐筆複製，編輯時不會改到原本的資料
export function toPurchaseInfoForm(source: PurchaseInfo): PurchaseInfoForm {
  return {
    ...source,
    extraCosts: (source.extraCosts ?? []).map(cost => ({ ...cost })),
    sellingFees: (source.sellingFees ?? []).map(fee => ({ ...fee })),
  }
}

// 名稱與金額都沒填的列（例如按了新增一筆卻沒填）
const isEmptyRow = (row: { name: string, price: number | null }) => !row.name?.trim() && (row.price === null || row.price === undefined || String(row.price).trim() === '')

// 送出前略過沒填的追加金額列與手續費列，避免整份表單被 server 擋下
export function withoutEmptyRows<T extends { extraCosts?: PurchaseExtraCost[], sellingFees?: PurchaseSellingFee[] }>(form: T): T {
  return {
    ...form,
    ...(form.extraCosts ? { extraCosts: form.extraCosts.filter(cost => !isEmptyRow(cost)) } : {}),
    ...(form.sellingFees ? { sellingFees: form.sellingFees.filter(fee => !isEmptyRow(fee)) } : {}),
  }
}
