import { Currency, SizeUnit } from '~/types/model'
import { SellingChannel } from '~/types/purchaseInfo'
import { isValidModelStatus } from '~/utils/modelStatus'
import { MAX_VIDEOS, isYouTubeVideoId } from '~/utils/youtube'

// 模型、尺寸、購買紀錄寫入 API 的欄位白名單：只挑出允許的欄位並轉成正確型別，前端多送的 id、modelId、userId、關聯資料一律忽略
// 回傳 { data } 或 { error }（給使用者看的中文訊息）；partial 為 true（修改）時沒帶的欄位不更動，false（新增）時檢查必填欄位

export type InputResult<T> = { data: T, error?: undefined } | { data?: undefined, error: string }

class InputError extends Error {}
const fail = (message: string): never => { throw new InputError(message) }

type FieldReader = (value: unknown, label: string) => unknown

const readString: FieldReader = (value, label) => typeof value === 'string' ? value : fail(`${label}格式不正確`)
const readRequiredString: FieldReader = (value, label) => typeof value === 'string' && value.trim() ? value : fail(`請輸入${label}`)
const readNullableString: FieldReader = (value, label) => value === null ? null : readString(value, label)
const readStringArray: FieldReader = (value, label) =>
  Array.isArray(value) && value.every(item => typeof item === 'string') ? value : fail(`${label}格式不正確`)
// YouTube 影片 ID 清單：每個都要是合法 ID，去重複，最多 MAX_VIDEOS 支
const readYouTubeVideoIds: FieldReader = (value, label) => {
  if (!Array.isArray(value) || !value.every(isYouTubeVideoId)) return fail(`${label}格式不正確`)
  const ids = [...new Set(value)]
  return ids.length > MAX_VIDEOS ? fail(`${label}最多 ${MAX_VIDEOS} 支`) : ids
}
const readNullableDate: FieldReader = (value, label) => {
  if (value === null || value === '') return null
  const date = typeof value === 'string' || typeof value === 'number' || value instanceof Date ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date : fail(`${label}格式不正確`)
}
const toNumber = (value: unknown) => typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : NaN
const readNonNegativeNumber: FieldReader = (value, label) => {
  const num = toNumber(value)
  return Number.isFinite(num) && num >= 0 ? num : fail(`請輸入正確的${label}`)
}
const readNonNegativeNumberOrNull: FieldReader = (value, label) => value === null || value === '' ? null : readNonNegativeNumber(value, label)
const readEnum = (values: readonly unknown[]): FieldReader => (value, label) => values.includes(value) ? value : fail(`${label}不正確`)
const readNullableEnum = (values: readonly unknown[]): FieldReader => (value, label) => value === null || value === '' ? null : readEnum(values)(value, label)
// 短文字（去頭尾空白，空字串視為 null），超過長度回傳錯誤
const readShortText = (maxLength: number): FieldReader => (value, label) => {
  if (value === null) return null
  const text = (readString(value, label) as string).trim()
  if (text.length > maxLength) fail(`${label}最多 ${maxLength} 個字`)
  return text || null
}

export const SELLING_CHANNEL_NOTE_MAX_LENGTH = 50
export const PURCHASE_INFO_NOTE_MAX_LENGTH = 500
export const EXTRA_COST_NAME_MAX_LENGTH = 50
export const MAX_EXTRA_COSTS = 20
export const SELLING_NOTE_MAX_LENGTH = 500
export const SELLING_FEE_NAME_MAX_LENGTH = 50
export const MAX_SELLING_FEES = 20

export type SellingFeeInput = { name: string, price: number }

// 賣出手續費清單：每筆只挑名稱與金額（幣種跟賣出價相同），前端多送的 id、purchaseInfoId 忽略；整份清單取代原本的手續費
const readSellingFees: FieldReader = (value, label) => {
  if (!Array.isArray(value)) return fail(`${label}格式不正確`)
  if (value.length > MAX_SELLING_FEES) return fail(`${label}最多 ${MAX_SELLING_FEES} 筆`)
  return value.map((item, index): SellingFeeInput => {
    if (!item || typeof item !== 'object') return fail(`${label}格式不正確`)
    const source = item as Record<string, unknown>
    const prefix = `第 ${index + 1} 筆${label}的`
    const name = readShortText(SELLING_FEE_NAME_MAX_LENGTH)(source.name ?? '', `${prefix}名稱`) as string | null
    if (!name) return fail(`請輸入${prefix}名稱`)
    return { name, price: readNonNegativeNumber(source.price, `${prefix}金額`) as number }
  })
}

export type ExtraCostInput = { name: string, price: number, currency: string, exchangeRate: number | null, date: Date | null }

// 追加金額清單：每筆只挑名稱、金額、幣種、匯率、日期，前端多送的 id、purchaseInfoId 忽略；整份清單取代原本的追加金額
const readExtraCosts: FieldReader = (value, label) => {
  if (!Array.isArray(value)) return fail(`${label}格式不正確`)
  if (value.length > MAX_EXTRA_COSTS) return fail(`${label}最多 ${MAX_EXTRA_COSTS} 筆`)
  return value.map((item, index): ExtraCostInput => {
    if (!item || typeof item !== 'object') return fail(`${label}格式不正確`)
    const source = item as Record<string, unknown>
    const prefix = `第 ${index + 1} 筆${label}的`
    const name = readShortText(EXTRA_COST_NAME_MAX_LENGTH)(source.name ?? '', `${prefix}名稱`) as string | null
    if (!name) return fail(`請輸入${prefix}名稱`)
    return {
      name,
      price: readNonNegativeNumber(source.price, `${prefix}金額`) as number,
      currency: readEnum(currencies)(source.currency, `${prefix}幣種`) as string,
      exchangeRate: source.exchangeRate === undefined ? null : readNonNegativeNumberOrNull(source.exchangeRate, `${prefix}匯率`) as number | null,
      date: source.date === undefined ? null : readNullableDate(source.date, `${prefix}日期`) as Date | null,
    }
  })
}

type FieldSpec = { label: string, read: FieldReader, required?: boolean }

function parseFields<T>(body: unknown, specs: Record<string, FieldSpec>, partial: boolean): InputResult<T> {
  try {
    if (!body || typeof body !== 'object') fail('資料格式不正確')
    const source = body as Record<string, unknown>
    const data: Record<string, unknown> = {}
    for (const [key, spec] of Object.entries(specs)) {
      if (source[key] === undefined) {
        if (spec.required && !partial) fail(`請輸入${spec.label}`)
        continue
      }
      data[key] = spec.read(source[key], spec.label)
    }
    return { data: data as T }
  }
  catch (error) {
    if (error instanceof InputError) return { error: error.message }
    throw error
  }
}

const currencies = Object.values(Currency)

const purchaseInfoFields: Record<string, FieldSpec> = {
  status: { label: '狀態', required: true, read: (value, label) => { const num = toNumber(value); return isValidModelStatus(num) ? num : fail(`${label}不正確`) } },
  e_commerce_name: { label: '購買平台', required: true, read: readRequiredString },
  currency: { label: '購買幣種', required: true, read: readEnum(currencies) },
  price: { label: '購買價格', required: true, read: readNonNegativeNumber },
  exchangeRate: { label: '購買匯率', read: readNonNegativeNumberOrNull },
  //賣出價格欄位清空時視為 0（資料庫不允許空值）
  sellingPrice: { label: '賣出價格', read: (value, label) => value === null || value === '' ? 0 : readNonNegativeNumber(value, label) },
  sellingCurrency: { label: '賣出幣種', read: readEnum(currencies) },
  sellingExchangeRate: { label: '賣出匯率', read: readNonNegativeNumberOrNull },
  amount: {
    label: '數量',
    required: true,
    read: (value, label) => { const num = toNumber(value); return Number.isInteger(num) && num > 0 ? num : fail(`請輸入正確的${label}`) },
  },
  shop_name: { label: '購買商家', read: readNullableString },
  purchase_date: { label: '購買日期', read: readNullableDate },
  sellingDate: { label: '賣出日期', read: readNullableDate },
  sellingChannel: { label: '賣出通路', read: readNullableEnum(Object.values(SellingChannel)) },
  sellingChannelNote: { label: '通路說明', read: readShortText(SELLING_CHANNEL_NOTE_MAX_LENGTH) },
  note: { label: '備註', read: readShortText(PURCHASE_INFO_NOTE_MAX_LENGTH) },
  extraCosts: { label: '追加金額', read: readExtraCosts },
  sellingFees: { label: '手續費', read: readSellingFees },
  sellingNote: { label: '賣出備註', read: readShortText(SELLING_NOTE_MAX_LENGTH) },
}

export type PurchaseInfoInput = {
  status: number
  e_commerce_name: string
  currency: string
  price: number
  exchangeRate?: number | null
  sellingPrice?: number
  sellingCurrency?: string
  sellingExchangeRate?: number | null
  amount: number
  shop_name?: string | null
  purchase_date?: Date | null
  sellingDate?: Date | null
  sellingChannel?: SellingChannel | null
  sellingChannelNote?: string | null
  note?: string | null
  extraCosts?: ExtraCostInput[]
  sellingFees?: SellingFeeInput[]
  sellingNote?: string | null
}

// 購買紀錄：對應的完成資訊（finishInfoId）不在白名單內，只能透過完成資訊表單或購買紀錄的對應 API 設定
// 賣出通路不是「其他」時，通路說明一律清空（避免切換通路後留下舊說明）
// 部分更新時通路說明只能跟通路一起送：只送說明時忽略，避免在不是「其他」的紀錄上留下說明
export function parsePurchaseInfoInput(body: unknown, options: { partial: true }): InputResult<Partial<PurchaseInfoInput>>
export function parsePurchaseInfoInput(body: unknown, options?: { partial?: false }): InputResult<PurchaseInfoInput>
export function parsePurchaseInfoInput(body: unknown, { partial = false }: { partial?: boolean } = {}) {
  const result = parseFields<Partial<PurchaseInfoInput>>(body, purchaseInfoFields, partial)
  if (result.data && result.data.sellingChannel !== SellingChannel.其他 && result.data.sellingChannelNote !== undefined) {
    if (partial && result.data.sellingChannel === undefined) delete result.data.sellingChannelNote
    else result.data.sellingChannelNote = null
  }
  return result
}

const myModelFields: Record<string, FieldSpec> = {
  name_zh: { label: '中文名稱', required: true, read: readRequiredString },
  name_en: { label: '英文名稱', read: readNullableString },
  display_name: { label: '展示名稱', read: readNullableString },
  article_number: { label: '產品編號', read: readNullableString },
  brand: { label: '品牌', read: readNullableString },
  scale: { label: '比例', read: readNullableString },
  type: { label: '類型', read: readNullableString },
  theme: { label: '題材', read: readRequiredString },
  main_img: { label: '主圖', read: readNullableString },
  panting_guide: { label: '塗裝指南', read: readStringArray },
  imgs: { label: '圖片', read: readStringArray },
  videos: { label: '影片', read: readYouTubeVideoIds },
  PD: { label: '出廠日期', read: readNullableDate },
}

export type MyModelInput = {
  name_zh: string
  name_en?: string | null
  display_name?: string | null
  article_number?: string | null
  brand?: string | null
  scale?: string | null
  type?: string | null
  theme?: string
  main_img?: string | null
  panting_guide?: string[]
  imgs?: string[]
  videos?: string[]
  PD?: Date | null
}

// 模型基本資料：擁有者（userId）不在白名單內，新增時由 server 取登入者
export function parseMyModelInput(body: unknown, options: { partial: true }): InputResult<Partial<MyModelInput>>
export function parseMyModelInput(body: unknown, options?: { partial?: false }): InputResult<MyModelInput>
export function parseMyModelInput(body: unknown, { partial = false }: { partial?: boolean } = {}) {
  return parseFields(body, myModelFields, partial)
}

const modelSizeFields: Record<string, FieldSpec> = {
  unit: { label: '尺寸單位', required: true, read: readEnum(Object.values(SizeUnit)) },
  width: { label: '寬度', required: true, read: readNonNegativeNumber },
  length: { label: '長度', required: true, read: readNonNegativeNumber },
  height: { label: '高度', read: readNonNegativeNumberOrNull },
}

export type ModelSizeInput = { unit: string, width: number, length: number, height?: number | null }

// 模型尺寸：新增與修改都要求完整欄位（表單一律整筆送出）
export function parseModelSizeInput(body: unknown): InputResult<ModelSizeInput> {
  return parseFields(body, modelSizeFields, false)
}
