import type { Model } from "~/types/model"
import type { PublicListing } from "~/types/shop"
import { getModelDisplayName } from "./modelShowcase"
import { getListingTitle } from "./shopListing"

// 首頁熱門排行的項目：模型頁籤與商品頁籤共用同一套輪播卡牌/排行列
export interface HighlightItem {
  key: string
  model: Model //收藏數與代表圖的來源
  title: string
  to: string
  imgSrc?: string //優先顯示的圖（商品實拍照），沒有時依 ModelCoverImage 的順序退回
  price?: number //有值才顯示售價（商品）
}

export function modelToHighlightItem(model: Model): HighlightItem {
  return {
    key: `model-${model.id}`,
    model,
    title: getModelDisplayName(model),
    to: `/Gallery/${model.id}`,
  }
}

// 商品 API 的 model 不帶收藏，收藏數改用 models（store 的全部模型）中同 id 的模型；找不到時退回商品本身的 model（收藏數視為 0）
export function listingToHighlightItem(listing: PublicListing, models: Model[]): HighlightItem {
  return {
    key: `listing-${listing.id}`,
    model: models.find(model => model.id === listing.modelId) ?? listing.model,
    title: getListingTitle(listing),
    to: `/shop/${listing.id}`,
    imgSrc: listing.imgs[0],
    price: listing.price,
  }
}
