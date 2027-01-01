import type { CartItem } from "~/types/order"
import type { PurchaseInfo } from "~/types/purchaseInfo"
import { ListingStatus, type Listing, type PublicListingSummary } from "~/types/shop"
import { isListingPurchasable, getListingAvailable, getListingTitle } from "./shopListing"
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS } from "./order"
import { parsePositiveInt } from "./parsePositiveInt"
import type { ModelNameSource } from "./modelShowcase"

// 購物車（存在瀏覽器 localStorage）：存商品 id、數量與加入時的商品名稱，價格與剩餘數量一律用最新的公開商品資料核對
// 商品名稱只用來在商品被下架、刪除後（公開列表已查不到）提示買家是哪一件，不會送到 server
export type StoredCartItem = CartItem & { title?: string }
export const CART_TITLE_MAX_LENGTH = 100

function normalizeCartTitle(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const title = value.trim().slice(0, CART_TITLE_MAX_LENGTH)
  return title || undefined
}

function withTitle(item: CartItem, title: string | undefined): StoredCartItem {
  return title ? { ...item, title } : item
}

// 從 localStorage 讀出的內容不可信：只留格式正確的項目，同商品合併、數量限制在 1～MAX_ITEM_QUANTITY、最多 MAX_ORDER_ITEMS 種，名稱限長度
export function normalizeCart(raw: unknown): StoredCartItem[] {
  if (!Array.isArray(raw)) return []
  const result: StoredCartItem[] = []
  for (const item of raw) {
    const listingId = Number((item as CartItem)?.listingId)
    const quantity = Math.floor(Number((item as CartItem)?.quantity))
    if (!Number.isInteger(listingId) || listingId <= 0 || !Number.isFinite(quantity) || quantity < 1) continue
    const existing = result.find(entry => entry.listingId === listingId)
    if (existing) {
      existing.quantity = Math.min(MAX_ITEM_QUANTITY, existing.quantity + quantity)
      existing.title ??= normalizeCartTitle((item as StoredCartItem).title)
      if (!existing.title) delete existing.title
    }
    else if (result.length < MAX_ORDER_ITEMS) result.push(withTitle({ listingId, quantity: Math.min(MAX_ITEM_QUANTITY, quantity) }, normalizeCartTitle((item as StoredCartItem).title)))
  }
  return result
}

export type AddToCartResult = {
  cart: StoredCartItem[]
  quantity: number //加入後購物車裡這個商品的數量
  capped: boolean //超過剩餘數量被限制
  full: boolean //購物車種類已滿，沒有加入
}

// 加入購物車：同商品累加，最多到剩餘可買數量；title 傳商品名稱（同時更新成最新名稱）
export function addCartItem(cart: StoredCartItem[], listingId: number, quantity: number, available: number, title?: string): AddToCartResult {
  const limit = Math.min(available, MAX_ITEM_QUANTITY)
  const existing = cart.find(item => item.listingId === listingId)
  if (!existing && cart.length >= MAX_ORDER_ITEMS) return { cart, quantity: 0, capped: false, full: true }
  const wanted = (existing?.quantity ?? 0) + quantity
  const next = Math.max(0, Math.min(wanted, limit))
  if (next <= 0) return { cart, quantity: existing?.quantity ?? 0, capped: true, full: false }
  const savedTitle = normalizeCartTitle(title) ?? existing?.title
  const updated = existing
    ? cart.map(item => item.listingId === listingId ? withTitle({ listingId, quantity: next }, savedTitle) : item)
    : [...cart, withTitle({ listingId, quantity: next }, savedTitle)]
  return { cart: updated, quantity: next, capped: next < wanted, full: false }
}

export function setCartItemQuantity<T extends CartItem>(cart: T[], listingId: number, quantity: number): T[] {
  if (!Number.isInteger(quantity) || quantity < 1) return removeCartItem(cart, listingId)
  return cart.map(item => item.listingId === listingId ? { ...item, quantity: Math.min(quantity, MAX_ITEM_QUANTITY) } : item)
}

export function removeCartItem<T extends CartItem>(cart: T[], listingId: number): T[] {
  return cart.filter(item => item.listingId !== listingId)
}

export function getCartCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0)
}

export type CartLine = {
  listing: PublicListingSummary
  quantity: number
  available: number
  capped: boolean //購物車數量超過剩餘數量，已調整
}

// 購物車狀態 API（/api/shop/cart-status）的回傳：公開列表查不到的商品，由 server 判斷是被搶先下單還是已無法購買
// 名稱只在商品上架中時回傳（本來就公開過），已下架、刪除或不存在的商品不回名稱，避免用 id 查出未公開的商品
export type CartListingState = 'available' | 'taken' | 'unavailable'
export type CartListingStatus = { id: number, state: CartListingState, title: string | null }
type CartStatusSource = Pick<Listing, 'status' | 'title' | 'quantity' | 'reserved'> & {
  model: ModelNameSource
  purchaseInfo: Pick<PurchaseInfo, 'status' | 'amount'>
}

// server 用：上架中且還有可買件數 → available；上架中、可買件數為 0 且有保留件數（剩下的都被別人的待付款訂單保留）→ taken；其餘 → unavailable
export function getCartListingStatus(id: number, listing: CartStatusSource | null): CartListingStatus {
  if (!listing || listing.status !== ListingStatus.上架中) return { id, state: 'unavailable', title: null }
  const title = getListingTitle(listing)
  if (getListingAvailable(listing) > 0) return { id, state: 'available', title }
  return { id, state: listing.reserved > 0 ? 'taken' : 'unavailable', title }
}

// 購物車狀態 API 的 ids 參數（逗號分隔）：每個都要是正整數、去重後 1～MAX_ORDER_ITEMS 個，不合法回 null
export function parseCartStatusIds(raw: unknown): number[] | null {
  if (typeof raw !== 'string' || !raw) return null
  const parts = raw.split(',')
  if (parts.length > MAX_ORDER_ITEMS) return null
  const ids: number[] = []
  for (const part of parts) {
    const id = parsePositiveInt(part)
    if (!id) return null
    if (!ids.includes(id)) ids.push(id)
  }
  return ids
}

export type ReconciledCart = {
  lines: CartLine[]
  removed: number[] //買不到、已從購物車移除的商品 id
  taken: string[] //removed 之中被搶先下單的商品名稱
  unavailable: (string | null)[] //removed 之中已售完、下架或刪除的商品名稱；查不到名稱時為 null
  cart: StoredCartItem[]
}

// 用最新的公開商品資料核對購物車：公開列表查不到或買不到的移除，數量超過剩餘數量時調到剩餘數量
// 被移除的商品依 statuses（購物車狀態 API 的結果）分成「被搶先下單」與「已售完或下架」；沒有狀態時一律算後者
// 名稱優先用 server 回傳的，沒有時用購物車加入時存的名稱；回傳的 cart 會帶上最新名稱
export function reconcileCart(cart: StoredCartItem[], listings: PublicListingSummary[], statuses: CartListingStatus[] = []): ReconciledCart {
  const byId = new Map(listings.map(listing => [listing.id, listing]))
  const statusById = new Map(statuses.map(status => [status.id, status]))
  const lines: CartLine[] = []
  const removed: number[] = []
  const taken: string[] = []
  const unavailable: (string | null)[] = []
  for (const item of cart) {
    const listing = byId.get(item.listingId)
    if (!listing || !isListingPurchasable(listing)) {
      removed.push(item.listingId)
      const status = statusById.get(item.listingId)
      const title = status?.title ?? (listing ? getListingTitle(listing) : null) ?? item.title ?? null
      if (status?.state === 'taken' && title) taken.push(title)
      else unavailable.push(title)
      continue
    }
    const available = getListingAvailable(listing)
    const quantity = Math.min(item.quantity, available, MAX_ITEM_QUANTITY)
    lines.push({ listing, quantity, available, capped: quantity < item.quantity })
  }
  return {
    lines, removed, taken, unavailable,
    cart: lines.map(line => withTitle({ listingId: line.listing.id, quantity: line.quantity }, normalizeCartTitle(getListingTitle(line.listing)))),
  }
}

// 兩份購物車內容（含名稱）是否相同：核對後有差異才寫回 localStorage
export function isSameCart(a: StoredCartItem[], b: StoredCartItem[]): boolean {
  return a.length === b.length && a.every((item, index) =>
    item.listingId === b[index].listingId && item.quantity === b[index].quantity && (item.title ?? null) === (b[index].title ?? null))
}

const quoteTitles = (titles: string[]) => titles.map(title => `「${title}」`).join('、')

// reconcileCart 有移除或調降商品時給買家的提示，一則一行（購物車頁、結帳頁共用）；沒有變動回空陣列
// 舊版購物車沒存名稱的已下架商品只能列件數
export function getCartAdjustedNotices(result: Pick<ReconciledCart, 'lines' | 'taken' | 'unavailable'>): string[] {
  const named = result.unavailable.filter((title): title is string => !!title)
  const unnamed = result.unavailable.length - named.length
  return [
    ...(result.taken.length ? [`${quoteTitles(result.taken)}已有人搶先下單，已從購物車移除；若對方未在期限內付款，商品會重新開放購買`] : []),
    ...(named.length ? [`${quoteTitles(named)}已售完或下架，已從購物車移除`] : []),
    ...(unnamed > 0 ? [`${unnamed} 件商品已售完或下架，已從購物車移除`] : []),
    ...result.lines.filter(line => line.capped).map(line => `「${getListingTitle(line.listing)}」剩餘數量不足，已調整為 ${line.quantity} 件`),
  ]
}
