import { ModelStatus, type Model } from "~/types/model"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { ListingSort, ListingStatus, SalesPlatform, type BatchEditListingItem, type BatchListingItem, type Listing, type ListingFormRequest, type PlatformPrice, type PlatformPriceRules } from "~/types/shop"
import { getModelDisplayName, type ModelNameSource } from "./modelShowcase"
import { resolveFinishInfoAuthor, type CreatorSummary, type ResolvedAuthor } from "./creator"
import { getPlatformComparePrices, validatePlatformPriceInput } from "./platformPrice"
import { formatCoinRewardPercent, formatCoins, getListingCoinReward, readCoinAmount } from "./coin"

// 可上架的購買紀錄狀態（未入庫、已賣出不能上架）；不能用 isInStatus，它的未組裝分類包含未入庫
export const LISTABLE_STATUSES: ModelStatus[] = [ModelStatus.未組裝, ModelStatus.已組裝, ModelStatus.完成品]

export function canListPurchaseInfo(purchaseInfo: Pick<PurchaseInfo, 'status'>): boolean {
  return LISTABLE_STATUSES.includes(purchaseInfo.status)
}

export function getListingTitle(listing: Pick<Listing, 'title'> & { model: ModelNameSource }): string {
  return listing.title?.trim() || getModelDisplayName(listing.model)
}

// 商品貨號：帶本站商品 id，蝦皮主商品貨號與聯絡購買訊息共用，之後可對回本站商品
export function getListingSku(listing: Pick<Listing, 'id'>): string {
  return `MH-${listing.id}`
}

// 剩餘可買數量：以綁定的購買紀錄目前件數為上限（狀態不可上架時為 0），扣掉未完成訂單保留的數量
// 只要求計算用得到的欄位，server 用精簡查詢結果（例如優惠試算）也能直接傳入
type AvailabilitySource = Pick<Listing, 'quantity' | 'reserved'> & { purchaseInfo: Pick<PurchaseInfo, 'status' | 'amount'> }
export function getListingAvailable(listing: AvailabilitySource): number {
  if (!canListPurchaseInfo(listing.purchaseInfo)) return 0
  return Math.max(0, Math.min(listing.quantity, listing.purchaseInfo.amount) - listing.reserved)
}

// 已上架的購買紀錄要改件數或狀態時（修改、拆分）：有訂單保留中的件數就不能改到低於保留數量或改成不可上架，回傳錯誤訊息，可以改時回傳 null
export function getReservationConflict(reserved: number, next: Pick<PurchaseInfo, 'status' | 'amount'>): string | null {
  if (reserved <= 0) return null
  if (!canListPurchaseInfo(next) || next.amount < reserved) return `這筆購買紀錄有 ${reserved} 件在訂單保留中，請先到訂單管理處理訂單`
  return null
}

// 購買紀錄件數減少後，商品數量跟著調降到不超過件數（但不低於保留數量）；不需調整時回傳 null
export function getSyncedListingQuantity(listing: Pick<Listing, 'quantity' | 'reserved'>, amount: number): number | null {
  if (listing.quantity <= amount) return null
  return Math.max(amount, listing.reserved, 1)
}

export function isListingPurchasable(listing: AvailabilitySource & Pick<Listing, 'status'>): boolean {
  return listing.status === ListingStatus.上架中 && getListingAvailable(listing) > 0
}

// 上架/編輯商品的檢查，回傳錯誤訊息，合法時回傳 null
export function validateListingInput(
  input: Pick<ListingFormRequest, 'price' | 'shopeePrice' | 'quantity' | 'status'> & { coinReward?: number | null },
  purchaseInfo: Pick<PurchaseInfo, 'status' | 'amount'>,
  reserved = 0
): string | null {
  if (!isValidListingStatus(input.status)) return '商品狀態不正確'
  if (!Number.isInteger(input.price) || input.price <= 0) return '售價必須是大於 0 的整數'
  const shopeePriceError = validatePlatformPriceInput(input.shopeePrice, SalesPlatform.蝦皮)
  if (shopeePriceError) return shopeePriceError
  const coinRewardError = readCoinAmount(input.coinReward, '回饋模幣').error
  if (coinRewardError) return coinRewardError
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) return '數量必須是大於 0 的整數'
  //購買紀錄拆分/減少件數後商品數量可能超過件數，只有要上架中才擋，讓下架等操作不被卡住（剩餘可買數量本來就以件數為上限）
  if (input.status === ListingStatus.上架中 && input.quantity > purchaseInfo.amount) return `數量不能超過購買紀錄的件數（${purchaseInfo.amount}）`
  if (input.quantity < reserved) return `數量不能低於訂單保留中的件數（${reserved}）`
  if (input.status === ListingStatus.上架中 && !canListPurchaseInfo(purchaseInfo)) return '只有狀態為未組裝、已組裝、完成品的購買紀錄可以上架'
  return null
}

export function isValidListingStatus(status: unknown): status is ListingStatus {
  return typeof status === 'number' && Number.isInteger(status) && ListingStatus[status] !== undefined
}

// 賣場管理：列出還沒上架過、狀態可上架的購買紀錄
export function getListablePurchaseInfos(models: Model[], listedPurchaseInfoIds: number[]): { model: Model, purchaseInfo: PurchaseInfo }[] {
  const listed = new Set(listedPurchaseInfoIds)
  return models.flatMap(model =>
    (model.purchase_infos ?? [])
      .filter(info => canListPurchaseInfo(info) && !listed.has(info.id))
      .map(purchaseInfo => ({ model, purchaseInfo }))
  )
}

// 商品轉成上架表單送出格式，用於只改部分欄位（例如快速上下架）
export function toListingForm(listing: Listing): ListingFormRequest {
  return {
    purchaseInfoId: listing.purchaseInfoId,
    title: listing.title ?? null,
    price: listing.price,
    shopeePrice: listing.shopeePrice ?? null,
    coinReward: listing.coinReward ?? null,
    quantity: listing.quantity,
    description: listing.description ?? null,
    imgs: listing.imgs,
    videos: listing.videos ?? [],
    meetupOnly: listing.meetupOnly,
    alsoOnShopee: listing.alsoOnShopee,
    status: listing.status,
  }
}

// 商品圖片：實拍照優先，沒有時用購買紀錄對應的完成資訊照片；都沒有回傳空陣列
// （不退回模型的其他完成作品，避免未組裝或別台的完成照被當成這件商品；卡片代表圖再由 ModelCoverImage 退回主圖/佔位圖）
export function getListingImages(listing: Pick<Listing, 'imgs' | 'purchaseInfo'>): string[] {
  if (listing.imgs.length) return listing.imgs
  return listing.purchaseInfo.finishInfo?.gallery ?? []
}

// 商品的創作者：只看購買紀錄對應、有完成照的完成資訊（同「看這件商品的完成作品」），沒對應時沒有創作者（未組裝或別台的作者不算）
export function getListingAuthors(listing: Pick<Listing, 'purchaseInfo'>, creators: CreatorSummary[]): ResolvedAuthor[] {
  const linked = listing.purchaseInfo.finishInfo
  if (!linked?.gallery.length) return []
  const author = resolveFinishInfoAuthor(linked, creators)
  return author ? [author] : []
}

// 商品影片：規則同 getListingImages，商品自己沒掛影片時用購買紀錄對應的完成資訊影片
export function getListingVideos(listing: Pick<Listing, 'videos' | 'purchaseInfo'>): string[] {
  if (listing.videos?.length) return listing.videos
  return listing.purchaseInfo.finishInfo?.videos ?? []
}

// 公開 API 回傳前拿掉 owner 內部欄位（購買紀錄 id、是否同時掛外部平台、手填的平台售價），剩餘數量計算需要的 quantity/reserved 保留
// 外部平台只帶出算好的比價售價（platformPrices），不帶加價規則
type ListingPrivateKey = 'purchaseInfoId' | 'alsoOnShopee' | 'shopeePrice'
export function toPublicListing<T extends Pick<Listing, ListingPrivateKey | 'price'>>(
  listing: T,
  rules: PlatformPriceRules,
): Omit<T, ListingPrivateKey> & { platformPrices: PlatformPrice[] } {
  const { purchaseInfoId: _purchaseInfoId, alsoOnShopee: _alsoOnShopee, shopeePrice: _shopeePrice, ...publicListing } = listing
  return { ...publicListing, platformPrices: getPlatformComparePrices(listing, rules) }
}

// 每個模型的最低價商品（展示頁、模型卡片的「販售中」按鈕連到這件）；輸入應為可購買的公開商品列表
export function getLowestPriceListingByModel<T extends Pick<Listing, 'modelId' | 'price'>>(listings: T[]): Map<number, T> {
  const lowest = new Map<number, T>()
  for (const listing of listings) {
    const current = lowest.get(listing.modelId)
    if (!current || listing.price < current.price) lowest.set(listing.modelId, listing)
  }
  return lowest
}

// 商品狀態標籤（UBadge）顏色：上架中綠、已售完灰、已下架琥珀
export function getListingStatusBadgeColor(status: ListingStatus): 'green' | 'gray' | 'ochre' {
  if (status === ListingStatus.上架中) return 'green'
  if (status === ListingStatus.已售完) return 'gray'
  return 'ochre'
}

export function sortListings<T extends Pick<Listing, 'price' | 'createdAt'>>(listings: T[], sort: ListingSort): T[] {
  const sorted = [...listings]
  if (sort === ListingSort.價格低到高) return sorted.sort((a, b) => a.price - b.price)
  if (sort === ListingSort.價格高到低) return sorted.sort((a, b) => b.price - a.price)
  return sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

// 批次上架一次最多幾筆：前端彈窗與 server API 共用
// 回饋模幣輸入框（空字串、數字、數字字串）轉成表單值：留空代表依全站比例（null），其餘交給 validateListingInput 檢查
export function parseCoinRewardInput(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string' && value.trim() === '') return null
  return Number(value)
}

// 回饋模幣留空時的提示：依目前售價與全站比例算出約幾枚；short 給批次表單的窄欄位用
// rewardPercent 傳實際套用的比例（useSiteSettings 的 coinRewardPercent），全站回饋關閉或比例 0 時提示留空不回饋
export function getCoinRewardPlaceholder(priceInput: unknown, rewardPercent: number, short = false): string {
  if (rewardPercent <= 0) return '留空不回饋'
  const price = Number(priceInput)
  const valid = Number.isInteger(price) && price > 0
  if (short) return valid ? `留空 ${formatCoins(getListingCoinReward(price, null, rewardPercent))}` : '依全站比例'
  const base = `留空依全站 ${formatCoinRewardPercent(rewardPercent)}`
  return valid ? `${base}，約 ${formatCoins(getListingCoinReward(price, null, rewardPercent))}` : base
}

// 上架表單說明「回饋模幣留空」的規則
export function describeCoinRewardBlank(rewardPercent: number): string {
  return rewardPercent > 0 ? `留空時依全站 ${formatCoinRewardPercent(rewardPercent)} 計算` : '全站回饋未開啟，留空不回饋'
}

export const MAX_BATCH_LISTINGS = 50

// 批次編輯的單筆轉成完整的上架表單格式（沿用單筆的 validateListingInput 檢查）：標題、實拍照、影片沿用商品原值；
// 已售完的商品狀態維持已售完；description 為 undefined 代表不改描述
export function toBatchEditListingForm(
  listing: Pick<Listing, 'purchaseInfoId' | 'title' | 'description' | 'imgs' | 'videos' | 'status'>,
  item: BatchEditListingItem,
  description: string | null | undefined,
): ListingFormRequest {
  return {
    purchaseInfoId: listing.purchaseInfoId,
    title: listing.title ?? null,
    price: item.price,
    shopeePrice: item.shopeePrice,
    coinReward: item.coinReward,
    quantity: item.quantity,
    description: description === undefined ? listing.description ?? null : description,
    imgs: listing.imgs,
    videos: listing.videos ?? [],
    meetupOnly: item.meetupOnly,
    alsoOnShopee: item.alsoOnShopee,
    status: listing.status === ListingStatus.已售完 ? ListingStatus.已售完 : item.status,
  }
}

// 批次上架的單筆轉成上架表單格式（沿用單筆的 validateListingInput 檢查）：不帶標題與實拍照，描述與狀態整批共用
export function toBatchListingForm(
  item: BatchListingItem,
  shared: Pick<ListingFormRequest, 'description' | 'status'>
): ListingFormRequest {
  return {
    purchaseInfoId: item.purchaseInfoId,
    title: null,
    price: item.price,
    shopeePrice: item.shopeePrice,
    coinReward: item.coinReward,
    quantity: item.quantity,
    description: shared.description ?? null,
    imgs: [],
    videos: [],
    meetupOnly: item.meetupOnly,
    alsoOnShopee: item.alsoOnShopee,
    status: shared.status,
  }
}
