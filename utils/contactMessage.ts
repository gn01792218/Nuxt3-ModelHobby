import type { Model } from "~/types/model"
import type { Listing } from "~/types/shop"
import { getModelDisplayName } from "./modelShowcase"
import { getListingAvailable, getListingSku, getListingTitle } from "./shopListing"

// 聯絡賣家時帶入的訊息：開頭（可在聯絡資訊設定）＋固定附上的商品/模型資料＋待買家填寫的欄位，買家複製後貼到 LINE 或 Email
export const DEFAULT_BUY_MESSAGE = '您好，我想購買底下商品：'
export const INQUIRY_MESSAGE = '您好，我想詢問是否能購買底下模型：'
// 資料列之後固定附上數量（quantity 空字串代表留給買家填）與取貨方式（先固定面交）
function buildContactMessage(opening: string, rows: [string, string | undefined | null][], quantity = ''): string {
  const lines = rows
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}：${value}`)
  return [opening, ...lines, `數量：${quantity}`, '取貨方式：面交'].join('\n')
}

// 商品頁聯絡購買：opening 為賣家設定的開頭，空白時用預設開頭；url 為商品頁網址；剩餘可買數量只有 1 件時數量直接帶 1
export function buildListingBuyMessage(listing: Pick<Listing, 'id' | 'title' | 'price' | 'model' | 'quantity' | 'reserved' | 'purchaseInfo'>, url: string, opening?: string | null): string {
  return buildContactMessage(opening?.trim() || DEFAULT_BUY_MESSAGE, [
    ['商品名稱', getListingTitle(listing)],
    ['售價', `NT$ ${listing.price.toLocaleString('en-US')}`],
    ['品牌', listing.model.brand],
    ['商品貨號', getListingSku(listing)],
    ['商品頁', url],
  ], getListingAvailable(listing) === 1 ? '1' : '')
}

// 展示頁詢問是否能販售：沒有商品，只帶模型資料；url 為展示頁網址
export function buildModelInquiryMessage(model: Pick<Model, 'name_zh' | 'display_name' | 'brand'>, url: string): string {
  return buildContactMessage(INQUIRY_MESSAGE, [
    ['模型名稱', getModelDisplayName(model)],
    ['品牌', model.brand],
    ['展示頁', url],
  ])
}
