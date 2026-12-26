import { TW_BANKS, type TwBank } from "~/data/banks"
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

export function findBank(code: string): TwBank | undefined {
  return TW_BANKS.find(bank => bank.code === code)
}

// 帳號只留數字（去掉空白與連字號）
export function cleanAccountNo(accountNo: string): string {
  return accountNo.replace(/[\s-]/g, '')
}

// 儲存用的收款帳號：銀行名稱一律依代碼從清單帶入（不採用輸入的名稱），帳號去掉空白與連字號
export function resolvePaymentInfo(input?: Partial<Record<keyof ShopPaymentInfo, unknown>> | null): ShopPaymentInfo {
  const info = normalizePaymentInfo(input)
  return { ...info, bankName: findBank(info.bankCode)?.name ?? '', accountNo: cleanAccountNo(info.accountNo) }
}

export function isPaymentInfoEmpty(info: ShopPaymentInfo): boolean {
  return Object.values(normalizePaymentInfo(info)).every(value => value === '')
}

// 儲存前檢查，回傳錯誤訊息，合法時回傳 null；全部留空代表清除設定（銀行名稱由代碼帶入，不檢查）
export function validatePaymentInfo(input: ShopPaymentInfo): string | null {
  const info = normalizePaymentInfo({ ...input, bankName: '' })
  if (isPaymentInfoEmpty(info)) return null
  if (!findBank(info.bankCode)) return '請從清單選擇銀行'
  if (!/^\d{6,16}$/.test(cleanAccountNo(info.accountNo))) return '帳號必須是 6～16 位數字'
  if (!info.accountName || info.accountName.length > 30) return '請填寫戶名（最多 30 字）'
  return null
}

// 帳號位數跟該銀行常見位數不同時的提醒文字（只提醒、不擋儲存）；沒有該銀行的位數資料或帳號還沒填時回傳 null
export function getAccountLengthHint(bankCode: string, accountNo: string): string | null {
  const lengths = findBank(bankCode)?.accountLengths
  const digits = cleanAccountNo(accountNo)
  if (!lengths?.length || !/^\d+$/.test(digits) || lengths.includes(digits.length)) return null
  return `${findBank(bankCode)!.name}的帳號通常是 ${lengths.join(' 或 ')} 碼，目前是 ${digits.length} 碼，請對照存摺再確認一次`
}

// 只露出帳號末四碼（站長的變更通知信用，不在信裡寫完整帳號）
export function maskAccountNo(accountNo: string): string {
  const digits = cleanAccountNo(accountNo)
  if (!digits) return ''
  return `末四碼 ${digits.slice(-4)}`
}

// 買家匯款用得到的欄位（代碼、帳號、戶名）是否相同；只有銀行名稱的寫法不同不算變更
export function isSamePaymentInfo(a: ShopPaymentInfo, b: ShopPaymentInfo): boolean {
  const left = normalizePaymentInfo(a)
  const right = normalizePaymentInfo(b)
  return left.bankCode === right.bankCode
    && cleanAccountNo(left.accountNo) === cleanAccountNo(right.accountNo)
    && left.accountName === right.accountName
}
