import type { ShopPaymentInfo } from "~/types/order"

export const EMPTY_PAYMENT_INFO: ShopPaymentInfo = {
  bankCode: '',
  bankName: '',
  accountNo: '',
  accountName: '',
}

// 從任意輸入（表單、request body、DB 資料）取出收款帳號欄位並去頭尾空白，缺的欄位補空字串
export function normalizePaymentInfo(input?: Partial<Record<keyof ShopPaymentInfo, unknown>> | null): ShopPaymentInfo {
  const result = { ...EMPTY_PAYMENT_INFO }
  for (const key of Object.keys(EMPTY_PAYMENT_INFO) as (keyof ShopPaymentInfo)[]) {
    const value = input?.[key]
    result[key] = typeof value === 'string' ? value.trim() : ''
  }
  return result
}

// 四個欄位都填了才算設定完成；沒設定時結帳頁不開放下單
export function isPaymentInfoConfigured(info?: Partial<ShopPaymentInfo> | null): boolean {
  const normalized = normalizePaymentInfo(info)
  return Object.values(normalized).every(value => value !== '')
}

// 儲存前檢查，回傳錯誤訊息，合法時回傳 null；全部留空代表清除設定
export function validatePaymentInfo(input: ShopPaymentInfo): string | null {
  const info = normalizePaymentInfo(input)
  if (Object.values(info).every(value => value === '')) return null
  if (!/^\d{3}$/.test(info.bankCode)) return '銀行代碼必須是 3 位數字'
  if (!info.bankName || info.bankName.length > 30) return '請填寫銀行名稱（最多 30 字）'
  if (!/^\d{6,16}$/.test(info.accountNo.replace(/[\s-]/g, ''))) return '帳號必須是 6～16 位數字'
  if (!info.accountName || info.accountName.length > 30) return '請填寫戶名（最多 30 字）'
  return null
}
