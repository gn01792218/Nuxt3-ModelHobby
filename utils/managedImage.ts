import { getR2FileName } from './watermark'

// 由 server 檢查並重新輸出的圖片（網站設定、作者頻道）：上傳限制、處理規格與網址檢查，前端與 server 共用

// 只收點陣圖（SVG 可夾帶腳本），server 會依用途重新縮放、轉檔
export const MANAGED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp'
export const MANAGED_IMAGE_MAX_BYTES = 2 * 1024 * 1024
export const MANAGED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const MANAGED_IMAGE_URL_MAX_LENGTH = 500

export interface ManagedImageSpec {
  label: string
  hint: string //後台顯示的建議尺寸
  width: number
  height: number
  fit: 'inside' | 'contain' | 'cover'
  format: 'webp' | 'png' | 'jpeg'
}

// 只接受自己這個用途上傳的圖（檔名前綴）；server 另外檢查網址開頭是本站的 R2
export function isManagedImageUrl(filePrefix: string, url: string): boolean {
  return /^https:\/\//.test(url) && (getR2FileName(url) ?? '').startsWith(filePrefix)
}
