import { base64ToBytes } from "./base64"

// 儲存在資料庫的蝦皮範本檔（全站一份，限 owner）：檔名與大小限制、上傳內容檢查
// 範本欄位格式的檢查要用 exceljs 讀檔，在瀏覽器儲存前做（utils/shopeeWorkbook.ts 的 validateShopeeTemplate），這裡只做伺服器也能做的基本檢查
export const SHOPEE_TEMPLATE_MAX_BYTES = 4 * 1024 * 1024 //base64 後約 5.4MB，低於 serverless 函式請求上限
export const SHOPEE_TEMPLATE_FILE_NAME_MAX = 100
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04] //xlsx 是 zip 格式，開頭固定是 PK\x03\x04

export function validateShopeeTemplateFile(fileName: string, bytes: Uint8Array): string | null {
  if (!fileName || fileName.length > SHOPEE_TEMPLATE_FILE_NAME_MAX) return `檔名需為 1～${SHOPEE_TEMPLATE_FILE_NAME_MAX} 字`
  if (!fileName.toLowerCase().endsWith('.xlsx')) return '請選擇 .xlsx 檔案'
  if (!bytes.length) return '檔案是空的'
  if (bytes.length > SHOPEE_TEMPLATE_MAX_BYTES) return `檔案不可超過 ${SHOPEE_TEMPLATE_MAX_BYTES / 1024 / 1024}MB`
  if (!ZIP_SIGNATURE.every((byte, index) => bytes[index] === byte)) return '檔案不是 .xlsx 格式'
  return null
}

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000 //台灣固定 UTC+8、沒有夏令時間

// 顯示已儲存範本用：「檔名（yyyy/m/d hh:mm 儲存）」，時間一律以台灣時區顯示
// 不用 toLocaleString：輸出的空白等字元會隨執行環境的地區資料版本不同
export function describeShopeeTemplate(info: { fileName: string, updatedAt: string | Date }): string {
  const t = new Date(new Date(info.updatedAt).getTime() + TAIPEI_OFFSET_MS)
  const pad = (n: number) => String(n).padStart(2, '0')
  const savedAt = `${t.getUTCFullYear()}/${t.getUTCMonth() + 1}/${t.getUTCDate()} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`
  return `${info.fileName}（${savedAt} 儲存）`
}

// 解析儲存範本 API 的 request body（{ fileName, data: base64 }），不合格回傳錯誤訊息
export function parseShopeeTemplateUpload(body: unknown): { fileName: string, bytes: Uint8Array } | string {
  const { fileName, data } = (body ?? {}) as { fileName?: unknown, data?: unknown }
  if (typeof fileName !== 'string' || typeof data !== 'string') return '請選擇範本檔案'
  //先擋長度再解碼，避免超大字串佔用記憶體
  if (data.length > Math.ceil(SHOPEE_TEMPLATE_MAX_BYTES / 3) * 4) return `檔案不可超過 ${SHOPEE_TEMPLATE_MAX_BYTES / 1024 / 1024}MB`
  const bytes = base64ToBytes(data)
  if (!bytes) return '檔案內容格式錯誤'
  const trimmedName = fileName.trim()
  const error = validateShopeeTemplateFile(trimmedName, bytes)
  return error ?? { fileName: trimmedName, bytes }
}
