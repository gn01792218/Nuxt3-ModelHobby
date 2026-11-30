import type { Model } from "~/types/model"
import type { PublicListing } from "~/types/shop"

export type ListingCategoryField = 'type' | 'brand' | 'scale' | 'theme'

// 商品 API 的 model 不帶收藏：收藏數/收藏按鈕改用 models（store 的全部模型）中同 id 的模型，找不到時退回商品本身的 model（收藏數視為 0）
export function getListingFavoriteModel(listing: Pick<PublicListing, 'modelId' | 'model'>, models: Model[]): Model {
  return models.find(model => model.id === listing.modelId) ?? listing.model
}

// 可重現的亂數（mulberry32）：同一個 seed 產生同一串數字，讓 SSR 與瀏覽器隨機結果一致
function createSeededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 依 seed 洗牌後取前 count 筆，不改動原陣列
export function seededPick<T>(items: T[], count: number, seed: number): T[] {
  const random = createSeededRandom(seed)
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled.slice(0, count)
}

// 跟目前商品同類別/品牌/比例/題材的其他商品，依 seed 隨機取 limit 筆（讓每個商品都有曝光機會）；目前商品沒有該欄位時回傳空陣列
export function pickRelatedListings<T extends Pick<PublicListing, 'id' | 'model'>>(
  listings: T[],
  current: Pick<PublicListing, 'id' | 'model'>,
  field: ListingCategoryField,
  seed: number,
  limit = 8
): T[] {
  const value = current.model[field]
  if (!value) return []
  const related = listings.filter(listing => listing.id !== current.id && listing.model[field] === value)
  return seededPick(related, limit, seed)
}

// 沒有任何相關商品時的備案：目前商品以外的其他商品，依 seed 隨機取 limit 筆
export function pickOtherListings<T extends Pick<PublicListing, 'id'>>(
  listings: T[],
  current: Pick<PublicListing, 'id'>,
  seed: number,
  limit = 8
): T[] {
  return seededPick(listings.filter(listing => listing.id !== current.id), limit, seed)
}
