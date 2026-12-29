import { Currency, ModelStatus } from "~/types/model"
import { SellingChannel, type PurchaseInfo } from "~/types/purchaseInfo"
import { ListingStatus, SalesPlatform, type Listing, type PriceRule, type SellListingRequest } from "~/types/shop"
import { getListingAvailable } from "./shopListing"
import { getPlatformPrice } from "./platformPrice"
import { parsePurchaseInfoInput, type InputResult, type SellingFeeInput } from "./modelInput"

// 賣出商品：從商品記一筆賣出，購買紀錄部分賣出就拆分、全部賣出就整筆改成已賣出，商品數量同步扣掉、賣完自動改成已售完

type SaleListing = Pick<Listing, 'status' | 'quantity' | 'reserved'> & { purchaseInfo: Pick<PurchaseInfo, 'status' | 'amount'> }

export const SELLING_CHANNEL_OPTIONS = (Object.keys(SellingChannel) as (keyof typeof SellingChannel)[])
  .map(label => ({ label, value: SellingChannel[label] }))

// 賣出通路顯示文字：「其他」有說明時帶上說明，沒記錄回傳 null
export function getSellingChannelLabel(channel: SellingChannel | null | undefined, note?: string | null): string | null {
  const option = SELLING_CHANNEL_OPTIONS.find(item => item.value === channel)
  if (!option) return null
  return channel === SellingChannel.其他 && note?.trim() ? `${option.label}（${note.trim()}）` : option.label
}

// 可賣出的件數：已售完的商品為 0，其餘與前台可買數量相同（以購買紀錄件數為上限、扣掉保留中的件數），已下架的商品也能記賣出
export function getSellableQuantity(listing: SaleListing): number {
  if (listing.status === ListingStatus.已售完) return 0
  return getListingAvailable(listing)
}

// 賣出視窗的預設賣價（單價）：蝦皮帶蝦皮售價（手填或依加價規則），其他通路帶本站售價
export function getDefaultSalePrice(listing: Pick<Listing, 'price' | 'shopeePrice'>, channel: SellingChannel, shopeeRule: PriceRule | null | undefined): number {
  return channel === SellingChannel.蝦皮 ? getPlatformPrice(listing, SalesPlatform.蝦皮, shopeeRule) : listing.price
}

export type SaleInput = {
  quantity: number
  sellingPrice: number
  sellingCurrency: Currency
  sellingExchangeRate: number | null
  sellingDate: Date
  sellingChannel: SellingChannel
  sellingChannelNote: string | null
  sellingFees: SellingFeeInput[]
  sellingNote: string | null
}

// 賣出表單檢查與轉型（前端與 server 共用）：賣出欄位沿用購買紀錄白名單的規則，另外檢查數量不超過可賣件數、通路與日期必填
export function parseSaleInput(body: SellListingRequest | unknown, listing: SaleListing): InputResult<SaleInput> {
  const sellable = getSellableQuantity(listing)
  if (sellable <= 0) return { error: '這個商品沒有可賣出的數量' }
  const source = (body ?? {}) as Record<string, unknown>
  const quantity = typeof source.quantity === 'string' ? Number(source.quantity) : source.quantity
  if (!Number.isInteger(quantity) || (quantity as number) < 1 || (quantity as number) > sellable) {
    return { error: `賣出數量必須是 1～${sellable} 的整數` }
  }
  if (source.sellingPrice === null || source.sellingPrice === undefined || source.sellingPrice === '') return { error: '請輸入賣出價格' }
  if (!source.sellingChannel) return { error: '請選擇賣出通路' }
  if (!source.sellingDate) return { error: '請選擇賣出日期' }

  const { sellingPrice, sellingCurrency, sellingExchangeRate, sellingDate, sellingChannel, sellingChannelNote, sellingFees, sellingNote } = source
  const parsed = parsePurchaseInfoInput(
    {
      sellingPrice, sellingCurrency: sellingCurrency ?? Currency.TW, sellingExchangeRate: sellingExchangeRate ?? null, sellingDate, sellingChannel, sellingChannelNote: sellingChannelNote ?? null,
      sellingFees: sellingFees ?? [], sellingNote: sellingNote ?? null,
    },
    { partial: true }
  )
  if (parsed.error !== undefined) return { error: parsed.error }
  return {
    data: {
      quantity: quantity as number,
      sellingPrice: parsed.data.sellingPrice!,
      sellingCurrency: parsed.data.sellingCurrency as Currency,
      sellingExchangeRate: parsed.data.sellingExchangeRate ?? null,
      sellingDate: parsed.data.sellingDate!,
      sellingChannel: parsed.data.sellingChannel!,
      sellingChannelNote: parsed.data.sellingChannelNote ?? null,
      sellingFees: parsed.data.sellingFees ?? [],
      sellingNote: parsed.data.sellingNote ?? null,
    },
  }
}

export type SalePlan = {
  splitPurchaseInfo: boolean //部分賣出：拆一筆已賣出的購買紀錄；全部賣出：原紀錄直接改成已賣出（拆分規定原紀錄至少留 1 件）
  listingQuantity: number
  listingStatus: ListingStatus
}

// 賣出後購買紀錄與商品要怎麼變：賣完時商品改成已售完且數量不動（原紀錄若還有未賣的件數，之後能直接重新上架）；沒賣完就扣掉商品數量
// 剩下的件數都被其他訂單保留時不算賣完：那些訂單取消或逾期後件數要能回到前台
export function planSale(listing: SaleListing, quantity: number): SalePlan {
  const splitPurchaseInfo = quantity < listing.purchaseInfo.amount
  const remainingAmount = listing.purchaseInfo.amount - quantity
  const remainingQuantity = listing.quantity - quantity
  const soldOut = Math.min(remainingQuantity, remainingAmount) <= 0
  return {
    splitPurchaseInfo,
    listingQuantity: soldOut ? listing.quantity : remainingQuantity,
    listingStatus: soldOut ? ListingStatus.已售完 : listing.status,
  }
}

// 賣出寫進購買紀錄的欄位（拆出的新紀錄或整筆賣出的原紀錄）；手續費是子表，由呼叫端另外寫入
export function getSoldPurchaseInfoData(input: SaleInput) {
  const { quantity: _quantity, sellingFees: _sellingFees, ...selling } = input
  return { ...selling, status: ModelStatus.已賣出 }
}
