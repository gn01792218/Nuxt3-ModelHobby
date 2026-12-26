import { TW_BANKS, type TwBank } from "~/data/banks"
import type { PaymentAccountInput, ShopPaymentInfo } from "~/types/order"
import type { ToastOptions } from "~/types/toast"

// 收款帳號最多存幾組、站長自訂名稱最多幾個字
export const PAYMENT_ACCOUNT_LIMIT = 10
export const PAYMENT_ACCOUNT_LABEL_MAX_LENGTH = 20

// 買家看到的收款帳號改變後（新增並啟用、修改或切換使用中帳號）提醒站長先轉 1 元測試
export const PAYMENT_ACCOUNT_TEST_TRANSFER_TOAST: ToastOptions = {
  title: '已更新使用中的收款帳號',
  description: '建議用另一個帳戶轉 1 元到這個帳號，確認帳號、戶名都正確再開始收單。',
  color: 'green',
  icon: 'i-heroicons-information-circle',
  timeout: 15000,
}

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

// 儲存前檢查，回傳錯誤訊息，合法時回傳 null（銀行名稱由代碼帶入，不檢查）
export function validatePaymentInfo(input: ShopPaymentInfo): string | null {
  const info = normalizePaymentInfo(input)
  if (!findBank(info.bankCode)) return '請從清單選擇銀行'
  if (!/^\d{6,16}$/.test(cleanAccountNo(info.accountNo))) return '帳號必須是 6～16 位數字'
  if (!info.accountName || info.accountName.length > 30) return '請填寫戶名（最多 30 字）'
  return null
}

// 儲存用的收款帳號（含站長自訂名稱）：銀行名稱依代碼帶入、帳號去掉空白與連字號、名稱去頭尾空白
export function resolvePaymentAccountInput(input: unknown): PaymentAccountInput {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  return { ...resolvePaymentInfo(raw), label: typeof raw.label === 'string' ? raw.label.trim() : '' }
}

export function validatePaymentAccount(input: PaymentAccountInput): string | null {
  if (input.label.length > PAYMENT_ACCOUNT_LABEL_MAX_LENGTH) return `名稱最多 ${PAYMENT_ACCOUNT_LABEL_MAX_LENGTH} 字`
  return validatePaymentInfo(input)
}

// 站長清單上顯示的名稱：有自訂名稱用名稱，否則用「銀行名稱 末四碼 xxxx」
export function getPaymentAccountTitle(account: PaymentAccountInput): string {
  return account.label || `${account.bankName} ${maskAccountNo(account.accountNo)}`.trim()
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
