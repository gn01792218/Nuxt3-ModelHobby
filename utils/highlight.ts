import type { Model } from "~/types/model"
import type { PlatformPrice, PublicListingSummary } from "~/types/shop"
import { getModelDisplayName } from "./modelShowcase"
import { getListingImages, getListingTitle } from "./shopListing"
import { getListingFavoriteModel } from "./relatedListings"

// 首頁熱門排行的項目：模型頁籤與商品頁籤共用同一套輪播卡牌/排行列
export interface HighlightItem {
  key: string
  model: Model //收藏數與代表圖的來源
  title: string
  to: string
  imgSrc?: string //優先顯示的圖（商品實拍照或對應完成照），沒有時依 ModelCoverImage 的順序退回
  finishFallback?: boolean //false 時代表圖不退回模型第一筆完成照（商品用），預設 true
  price?: number //有值才顯示售價（商品）
  saleTo?: string //有值時顯示「出清中」緞帶並連到這個商品頁：模型有上架中商品時帶入，商品項目一律帶入
  compare?: { price: number, platformPrices: PlatformPrice[] } //有外部平台比價時帶入（本站售價＋平台售價），交給 ShopPlatformSaving 顯示
}

type SaleListing = Pick<PublicListingSummary, 'id' | 'price' | 'platformPrices'>

// 商品有外部平台比價時才帶 compare
function toCompare(listing: Pick<PublicListingSummary, 'price' | 'platformPrices'>): Pick<HighlightItem, 'compare'> {
  return listing.platformPrices?.length ? { compare: { price: listing.price, platformPrices: listing.platformPrices } } : {}
}

// saleListing：這款模型上架中的商品（多件時最低價那件，見 getSaleListing），沒有就不帶
export function modelToHighlightItem(model: Model, saleListing?: SaleListing): HighlightItem {
  return {
    key: `model-${model.id}`,
    model,
    title: getModelDisplayName(model),
    to: `/Gallery/${model.id}`,
    ...(saleListing ? { saleTo: `/shop/${saleListing.id}`, ...toCompare(saleListing) } : {}),
  }
}

// 收藏數與代表圖用 store 中同 id 的模型（見 getListingFavoriteModel）
export function listingToHighlightItem(listing: PublicListingSummary, models: Model[]): HighlightItem {
  return {
    key: `listing-${listing.id}`,
    model: getListingFavoriteModel(listing, models),
    title: getListingTitle(listing),
    to: `/shop/${listing.id}`,
    imgSrc: getListingImages(listing)[0],
    finishFallback: false,
    price: listing.price,
    saleTo: `/shop/${listing.id}`,
    ...toCompare(listing),
  }
}
