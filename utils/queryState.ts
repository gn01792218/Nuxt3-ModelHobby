import type { Ref } from "vue"

// 篩選/排序/分頁狀態與網址 query 互轉用的純函式；網址內容由使用者控制，一律驗證後才採用

export type RawQueryValue = string | null | (string | null)[] | undefined
export type QueryUpdates = Record<string, string | undefined>

//關鍵字等自由輸入的參數最長保留的字數，避免網址塞入超長內容
export const QUERY_TEXT_MAX_LENGTH = 50

// 取出 query 的字串值：陣列只取第一個，非字串回傳 undefined
export function readQueryText(raw: RawQueryValue, maxLength: number = QUERY_TEXT_MAX_LENGTH): string | undefined {
    const value = Array.isArray(raw) ? raw[0] : raw
    if (typeof value !== 'string') return undefined
    return value.slice(0, maxLength)
}

// 只接受清單內的值（例如品牌、類型的選項），其餘回傳 undefined
export function readQueryOption<T extends string>(raw: RawQueryValue, allowed: readonly T[]): T | undefined {
    const value = readQueryText(raw)
    return allowed.find(option => option === value)
}

// 網址代碼 → 實際值（例如排序 price-desc → 「價格：高→低」），代碼不存在時回傳 undefined
export function readQueryCode<T>(raw: RawQueryValue, codes: Record<string, T>): T | undefined {
    const value = readQueryText(raw)
    return value !== undefined && Object.hasOwn(codes, value) ? codes[value] : undefined
}

// 實際值 → 網址代碼，找不到時回傳 undefined
export function toQueryCode<T>(value: T, codes: Record<string, T>): string | undefined {
    return Object.keys(codes).find(code => codes[code] === value)
}

// 把更新合併進目前的 query：值為空字串或 undefined 時移除該參數，不動其他參數
export function mergeQuery(current: Record<string, RawQueryValue>, updates: QueryUpdates): Record<string, RawQueryValue> {
    const next: Record<string, RawQueryValue> = { ...current }
    for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') delete next[key]
        else next[key] = value
    }
    return next
}

// 比較兩份 query 內容是否相同（不管參數順序），用來避免沒有變化時還去改網址
export function isSameQuery(a: Record<string, RawQueryValue>, b: Record<string, RawQueryValue>): boolean {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const key of keys) {
        if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) return false
    }
    return true
}

// 分頁標籤（以索引記在 state）同步到網址：網址存分頁名稱，只接受 labels 內的值，預設第一個分頁不寫進網址
export function tabQueryField(state: Ref<number>, labels: string[]) {
  return {
    state,
    defaultValue: 0,
    fromQuery: (raw: RawQueryValue) => {
      const label = readQueryOption(raw, labels)
      return label === undefined ? undefined : labels.indexOf(label)
    },
    toQuery: (index: number) => labels[index],
  }
}
