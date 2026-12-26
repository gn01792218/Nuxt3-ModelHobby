import type { CartItem } from "~/types/order"
import type { PublicListing } from "~/types/shop"
import { isListingPurchasable, getListingAvailable } from "./shopListing"
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS } from "./order"

// 購物車（存在瀏覽器 localStorage）：只存商品 id 與數量，顯示與結帳前一律用最新的公開商品資料核對

// 從 localStorage 讀出的內容不可信：只留格式正確的項目，同商品合併、數量限制在 1～MAX_ITEM_QUANTITY、最多 MAX_ORDER_ITEMS 種
export function normalizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return []
  const result: CartItem[] = []
  for (const item of raw) {
    const listingId = Number((item as CartItem)?.listingId)
    const quantity = Math.floor(Number((item as CartItem)?.quantity))
    if (!Number.isInteger(listingId) || listingId <= 0 || !Number.isFinite(quantity) || quantity < 1) continue
    const existing = result.find(entry => entry.listingId === listingId)
    if (existing) existing.quantity = Math.min(MAX_ITEM_QUANTITY, existing.quantity + quantity)
    else if (result.length < MAX_ORDER_ITEMS) result.push({ listingId, quantity: Math.min(MAX_ITEM_QUANTITY, quantity) })
  }
  return result
}

export type AddToCartResult = {
  cart: CartItem[]
  quantity: number //加入後購物車裡這個商品的數量
  capped: boolean //超過剩餘數量被限制
  full: boolean //購物車種類已滿，沒有加入
}

// 加入購物車：同商品累加，最多到剩餘可買數量
export function addCartItem(cart: CartItem[], listingId: number, quantity: number, available: number): AddToCartResult {
  const limit = Math.min(available, MAX_ITEM_QUANTITY)
  const existing = cart.find(item => item.listingId === listingId)
  if (!existing && cart.length >= MAX_ORDER_ITEMS) return { cart, quantity: 0, capped: false, full: true }
  const wanted = (existing?.quantity ?? 0) + quantity
  const next = Math.max(0, Math.min(wanted, limit))
  if (next <= 0) return { cart, quantity: existing?.quantity ?? 0, capped: true, full: false }
  const updated = existing
    ? cart.map(item => item.listingId === listingId ? { ...item, quantity: next } : item)
    : [...cart, { listingId, quantity: next }]
  return { cart: updated, quantity: next, capped: next < wanted, full: false }
}

export function setCartItemQuantity(cart: CartItem[], listingId: number, quantity: number): CartItem[] {
  if (!Number.isInteger(quantity) || quantity < 1) return removeCartItem(cart, listingId)
  return cart.map(item => item.listingId === listingId ? { ...item, quantity: Math.min(quantity, MAX_ITEM_QUANTITY) } : item)
}

export function removeCartItem(cart: CartItem[], listingId: number): CartItem[] {
  return cart.filter(item => item.listingId !== listingId)
}

export function getCartCount(cart: CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0)
}

export type CartLine = {
  listing: PublicListing
  quantity: number
  available: number
  capped: boolean //購物車數量超過剩餘數量，已調整
}

// 用最新的公開商品資料核對購物車：買不到的（已下架、售完、刪除）列在 removed，數量超過剩餘數量時調到剩餘數量
export function reconcileCart(cart: CartItem[], listings: PublicListing[]): { lines: CartLine[], removed: number[], cart: CartItem[] } {
  const byId = new Map(listings.map(listing => [listing.id, listing]))
  const lines: CartLine[] = []
  const removed: number[] = []
  for (const item of cart) {
    const listing = byId.get(item.listingId)
    if (!listing || !isListingPurchasable(listing)) {
      removed.push(item.listingId)
      continue
    }
    const available = getListingAvailable(listing)
    const quantity = Math.min(item.quantity, available, MAX_ITEM_QUANTITY)
    lines.push({ listing, quantity, available, capped: quantity < item.quantity })
  }
  return { lines, removed, cart: lines.map(line => ({ listingId: line.listing.id, quantity: line.quantity })) }
}
