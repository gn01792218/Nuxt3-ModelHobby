import type { ShopContactInfo } from "~/types/shop"

export const EMPTY_CONTACT_INFO: ShopContactInfo = {
  lineId: '',
  email: '',
  phone: '',
  buyMessage: '',
}

// 買家用來聯絡賣家的聯絡方式欄位（不含聯絡購買訊息開頭）
export const CONTACT_METHOD_KEYS = ['lineId', 'email', 'phone'] as const satisfies readonly (keyof ShopContactInfo)[]

export const BUY_MESSAGE_MAX_LENGTH = 300

// 從任意輸入（表單、request body、DB 資料）取出聯絡資訊欄位並去頭尾空白，缺的欄位補空字串；訊息開頭的換行統一成 \n
export function normalizeContactInfo(input?: Partial<Record<keyof ShopContactInfo, unknown>> | null): ShopContactInfo {
  const result = { ...EMPTY_CONTACT_INFO }
  for (const key of Object.keys(EMPTY_CONTACT_INFO) as (keyof ShopContactInfo)[]) {
    const value = input?.[key]
    result[key] = typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : ''
  }
  return result
}

// 至少有一種聯絡方式，商品頁才顯示「聯絡購買」按鈕；只填訊息開頭不算
export function isContactInfoConfigured(info?: Partial<ShopContactInfo> | null): boolean {
  const normalized = normalizeContactInfo(info)
  return CONTACT_METHOD_KEYS.some(key => normalized[key] !== '')
}

// 儲存前檢查，回傳錯誤訊息，合法時回傳 null；全部留空代表清除設定
export function validateContactInfo(input: ShopContactInfo): string | null {
  const info = normalizeContactInfo(input)
  if (info.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email)) return 'Email 格式不正確'
  if (info.phone && !/^[\d\s()+-]+$/.test(info.phone)) return '電話只能包含數字、空白與「+ - ( )」'
  if (info.buyMessage.length > BUY_MESSAGE_MAX_LENGTH) return `聯絡購買訊息開頭最多 ${BUY_MESSAGE_MAX_LENGTH} 字`
  return null
}
