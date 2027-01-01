import type { Model } from "~/types/model"
import type { PublicListing } from "~/types/shop"
import { seededPick } from "~/utils/seededRandom"

export type ListingCategoryField = 'type' | 'brand' | 'scale' | 'theme'

// 商品 API 的 model 不帶收藏：收藏數/收藏按鈕改用 models（store 的全部模型）中同 id 的模型，找不到時退回商品本身的 model（收藏數視為 0）
export function getListingFavoriteModel(listing: Pick<PublicListing, 'modelId' | 'model'>, models: Model[]): Model {
  return models.find(model => model.id === listing.modelId) ?? listing.model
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
