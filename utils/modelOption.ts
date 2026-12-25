// 模型的品牌、比例、題材選項（後台可設定，存在 ModelOption 資料表）：種類、系統保留選項、名稱檢查與清單組合的純函式
// 模型本身仍存選項名稱字串（MyModel.brand/scale/theme），改名時由 API 一併更新使用中的模型

export const MODEL_OPTION_KINDS = ['brand', 'scale', 'theme'] as const
export type ModelOptionKind = typeof MODEL_OPTION_KINDS[number]

export const MODEL_OPTION_LABELS: Record<ModelOptionKind, string> = {
  brand: '品牌',
  scale: '比例',
  theme: '題材',
}

// 系統保留選項：程式會依名稱判斷（無比例不顯示比例標籤、題材預設其他），不存在資料表、不能新增同名、改名或刪除，位置固定
export const NO_SCALE = '無比例'
export const OTHER_BRAND = '其他_未知品牌'
export const OTHER_THEME = '其他'
const RESERVED: Record<ModelOptionKind, { first?: string, last?: string }> = {
  brand: { last: OTHER_BRAND },
  scale: { first: NO_SCALE },
  theme: { last: OTHER_THEME },
}

//新增模型表單優先帶入的比例；清單裡沒有時（被改名或刪除）改帶無比例，見 getValidModelOptionValues
export const DEFAULT_NEW_MODEL_SCALE = '1:72'

export const MODEL_OPTION_NAME_MAX_LENGTH = 30
export const MODEL_OPTION_MAX_COUNT = 200
//比例一律寫成「1:數字」，蝦皮匯出會轉成「1/數字」接在商品名稱後面
const SCALE_PATTERN = /^1:[1-9]\d{0,4}$/
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/

export type ModelOptionLists = Record<ModelOptionKind, string[]>

export interface ModelOptionRow {
  id: number
  kind: string
  name: string
  sortOrder: number
}

export interface ModelOptionAdminItem {
  id: number
  kind: ModelOptionKind
  name: string
  usageCount: number //使用這個選項的模型數量，大於 0 時不能刪除
}

export interface ModelOptionAdminData {
  items: ModelOptionAdminItem[]
  reserved: Record<ModelOptionKind, { name: string, position: 'first' | 'last', usageCount: number }[]>
}

export function isModelOptionKind(value: unknown): value is ModelOptionKind {
  return typeof value === 'string' && (MODEL_OPTION_KINDS as readonly string[]).includes(value)
}

export function getReservedModelOptions(kind: ModelOptionKind): { name: string, position: 'first' | 'last' }[] {
  const { first, last } = RESERVED[kind]
  return [
    ...(first ? [{ name: first, position: 'first' as const }] : []),
    ...(last ? [{ name: last, position: 'last' as const }] : []),
  ]
}

export function isReservedModelOption(kind: ModelOptionKind, name: string): boolean {
  return getReservedModelOptions(kind).some(option => option.name === name)
}

// 檢查並整理選項名稱（去頭尾空白、連續空白合併成一個）；不合法時回傳 { error }（給使用者看的中文訊息）
export function normalizeModelOptionName(kind: ModelOptionKind, raw: unknown): { name: string, error?: undefined } | { name?: undefined, error: string } {
  const label = MODEL_OPTION_LABELS[kind]
  if (typeof raw !== 'string') return { error: `請輸入${label}名稱` }
  const name = raw.trim().replace(/\s+/g, ' ')
  if (!name) return { error: `請輸入${label}名稱` }
  if (CONTROL_CHARS.test(name)) return { error: `${label}名稱含有不允許的字元` }
  if (name.length > MODEL_OPTION_NAME_MAX_LENGTH) return { error: `${label}名稱最多 ${MODEL_OPTION_NAME_MAX_LENGTH} 個字` }
  if (kind === 'scale' && !SCALE_PATTERN.test(name)) return { error: '比例請寫成「1:數字」，例如 1:35' }
  if (isReservedModelOption(kind, name)) return { error: `「${name}」是系統保留的${label}，不能使用` }
  return { name }
}

// 依 sortOrder（相同時依 id）排序
export function sortModelOptionRows<T extends ModelOptionRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
}

// 資料表內容 → 各種類的下拉選單清單（保留選項放在固定位置）
export function buildModelOptionLists(rows: ModelOptionRow[]): ModelOptionLists {
  const lists = {} as ModelOptionLists
  for (const kind of MODEL_OPTION_KINDS) {
    const names = sortModelOptionRows(rows.filter(row => row.kind === kind)).map(row => row.name)
    const reserved = getReservedModelOptions(kind)
    lists[kind] = [
      ...reserved.filter(option => option.position === 'first').map(option => option.name),
      ...names.filter(name => !isReservedModelOption(kind, name)),
      ...reserved.filter(option => option.position === 'last').map(option => option.name),
    ]
  }
  return lists
}

// 只有保留選項的清單：選項還沒載入或載入失敗時使用
export function emptyModelOptionLists(): ModelOptionLists {
  return buildModelOptionLists([])
}

// 下拉選單的選項：目前的值不在清單裡（例如舊資料）時補在最前面，避免編輯時被清空
export function withCurrentOption(options: string[], current: string | null | undefined): string[] {
  return current && !options.includes(current) ? [current, ...options] : options
}

// 新增模型表單打開時的品牌／比例／題材：沿用上次選的值，但不在目前清單裡（被改名或刪除）或沒選時換成預設值
// 預設值：比例優先 DEFAULT_NEW_MODEL_SCALE、不在清單就用無比例，題材用其他，品牌不選
// lists 為 null（清單還沒載入成功）時無法判斷是否被改名或刪除，上次的值一律保留，比例預設 DEFAULT_NEW_MODEL_SCALE
export function getValidModelOptionValues(lists: ModelOptionLists | null, previous: Partial<Record<ModelOptionKind, string | null | undefined>> = {}) {
  const keep = (kind: ModelOptionKind) => {
    const value = previous[kind]
    return value && (!lists || lists[kind].includes(value)) ? value : undefined
  }
  return {
    brand: keep('brand'),
    scale: keep('scale') ?? (!lists || lists.scale.includes(DEFAULT_NEW_MODEL_SCALE) ? DEFAULT_NEW_MODEL_SCALE : NO_SCALE),
    theme: keep('theme') ?? OTHER_THEME,
  }
}

// 表單裡「有值但已不在清單裡」（被改名或刪除）的欄位要換成什麼（預設值同 getValidModelOptionValues），沒選的與仍在清單裡的不動
// 用於送出被擋下、重新載入清單之後，讓使用者看出要重選哪個欄位
export function getUnknownModelOptionFixes(lists: ModelOptionLists, values: Partial<Record<ModelOptionKind, string | null | undefined>>) {
  const defaults = getValidModelOptionValues(lists, values)
  const fixes: Partial<Record<ModelOptionKind, string | undefined>> = {}
  for (const kind of MODEL_OPTION_KINDS) {
    const value = values[kind]
    if (value && !lists[kind].includes(value)) fixes[kind] = defaults[kind]
  }
  return fixes
}

// 選項改名成功後，把已載入的模型清單裡用舊名稱的模型改成新名稱（資料庫已由 API 一併更新）
export function renameOptionInModels(models: { brand?: string | null, scale?: string | null, theme?: string | null }[], kind: ModelOptionKind, from: string, to: string) {
  for (const model of models) {
    if (model[kind] === from) model[kind] = to
  }
}

// 調整排序的請求：ids 必須剛好是該種類現有的所有選項（不多不少、不重複），回傳是否合法
export function isValidModelOptionOrder(ids: unknown, existingIds: number[]): ids is number[] {
  if (!Array.isArray(ids) || ids.length !== existingIds.length) return false
  if (!ids.every(id => Number.isInteger(id))) return false
  const unique = new Set(ids)
  return unique.size === ids.length && existingIds.every(id => unique.has(id))
}

// 把 index 的項目往前（-1）或往後（+1）移一格，超出範圍時回傳原清單的複本
export function moveItem<T>(list: T[], index: number, offset: -1 | 1): T[] {
  const next = [...list]
  const target = index + offset
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return next
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}
