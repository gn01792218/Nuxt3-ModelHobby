import { StorageBucket } from '~/types/storage'

// 圖片的公開網址：資料庫存的是上傳端點網址（瀏覽器讀不到），顯示前轉成公開網址；純函式，不依賴上傳與 Supabase 用戶端，卡片顯示圖片時不會連帶載入上傳相關程式
const R2_PUBLIC_BASE_URLS: Record<StorageBucket, string> = {
  [StorageBucket.images]: 'https://pub-ea4ffee135904113a125e470f4010841.r2.dev',
  [StorageBucket.model_finish_info_images]: 'https://pub-73b4c2d30374470b97f76a027badce36.r2.dev',
}

const SUPABASE_REQUEST_CACHE_VERSION = 1 //請求舊版 Supabase 圖片時帶的快取版本

function getFileName(imgDbPath: string): string {
  const parts = imgDbPath.split('/')
  return parts[parts.length - 1]
}

// R2 物件的公開網址：key 為 bucket 內完整路徑（例如垃圾區的 trash/xxx.webp）
export function toR2ObjectPublicUrl(bucket: StorageBucket, key: string): string {
  return `${R2_PUBLIC_BASE_URLS[bucket]}/${key.split('/').map(encodeURIComponent).join('/')}`
}

// R2 上的圖：只取檔名接上該 bucket 的公開網域
export function toR2ImagePublicUrl(bucket: StorageBucket, imgDbPath: string): string {
  return `${R2_PUBLIC_BASE_URLS[bucket]}/${getFileName(imgDbPath)}`
}

// 舊版 Supabase Storage 的圖
export function toSupabaseImagePublicUrl(supabaseBaseUrl: string, bucket: StorageBucket, imgDbPath: string): string {
  return `${supabaseBaseUrl}/storage/v1/object/public/${bucket}/${imgDbPath}?version=${SUPABASE_REQUEST_CACHE_VERSION}`
}

// 依資料庫存的路徑判斷是 R2（網址含 cloudflare）還是舊版 Supabase；空值回空字串
export function toStoredImagePublicUrl(bucket: StorageBucket, imgDbPath: string, supabaseBaseUrl: string): string {
  if (!imgDbPath) return ''
  if (imgDbPath.includes('cloudflare')) return toR2ImagePublicUrl(bucket, imgDbPath)
  return toSupabaseImagePublicUrl(supabaseBaseUrl, bucket, imgDbPath)
}
