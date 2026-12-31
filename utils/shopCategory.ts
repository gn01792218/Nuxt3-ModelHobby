import { ModelStatus, ModelType, type Model } from "~/types/model"
import type { PurchaseInfo } from "~/types/purchaseInfo"

// 商店列表的商品分類（分頁）：網址用英文代碼，all 為全部
export type ListingCategory = 'kit' | 'finished' | 'accessory'
export type ShopTabCode = 'all' | ListingCategory

export const SHOP_TABS: { code: ShopTabCode, label: string }[] = [
  { code: 'all', label: '全部' },
  { code: 'kit', label: '組裝模型' },
  { code: 'finished', label: '完成品模型/公仔' },
  { code: 'accessory', label: '場景與配件' },
]

// 不是模型本體的類型，不論購買紀錄狀態一律歸到場景與配件
export const ACCESSORY_MODEL_TYPES: ModelType[] = [ModelType.場景, ModelType.工具, ModelType.顏料]
// 原廠就是完成品的類型
export const FINISHED_MODEL_TYPES: ModelType[] = [ModelType.成品模型, ModelType.公仔手辦]
// 已經組好的購買紀錄狀態
export const FINISHED_PURCHASE_STATUSES: ModelStatus[] = [ModelStatus.已組裝, ModelStatus.完成品]

// 商品分類：類型優先判斷場景與配件，其餘依「已組好的狀態或原廠完成品類型」分成完成品，剩下的是組裝模型
export function getListingCategory(listing: { model: Pick<Model, 'type'>, purchaseInfo: Pick<PurchaseInfo, 'status'> }): ListingCategory {
  const type = listing.model.type
  if (type && ACCESSORY_MODEL_TYPES.includes(type)) return 'accessory'
  if (FINISHED_PURCHASE_STATUSES.includes(listing.purchaseInfo.status)) return 'finished'
  if (type && FINISHED_MODEL_TYPES.includes(type)) return 'finished'
  return 'kit'
}

export function isInShopTab(listing: Parameters<typeof getListingCategory>[0], tab: ShopTabCode): boolean {
  return tab === 'all' || getListingCategory(listing) === tab
}

// 各分頁的商品數
export function countShopTabs(listings: Parameters<typeof getListingCategory>[0][]): Record<ShopTabCode, number> {
  const counts: Record<ShopTabCode, number> = { all: listings.length, kit: 0, finished: 0, accessory: 0 }
  for (const listing of listings) counts[getListingCategory(listing)]++
  return counts
}
