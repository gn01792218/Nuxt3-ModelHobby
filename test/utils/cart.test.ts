import { describe, expect, it } from 'vitest'
import { ListingStatus } from '~/types/shop'
import { addCartItem, getCartCount, normalizeCart, reconcileCart, removeCartItem, setCartItemQuantity } from '~/utils/cart'
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS } from '~/utils/order'
import { buildPublicListing } from '../fixtures/orders'

describe('normalizeCart', () => {
  it('只留格式正確的項目，同商品合併並限制數量', () => {
    expect(normalizeCart('壞掉的資料')).toEqual([])
    expect(normalizeCart([{ listingId: 1, quantity: 2 }, { listingId: 1, quantity: 3 }, { listingId: 'x', quantity: 1 }, { listingId: 2, quantity: 0 }, null]))
      .toEqual([{ listingId: 1, quantity: 5 }])
    expect(normalizeCart([{ listingId: 1, quantity: 1000 }])).toEqual([{ listingId: 1, quantity: MAX_ITEM_QUANTITY }])
  })
  it('最多保留 MAX_ORDER_ITEMS 種', () => {
    const raw = Array.from({ length: MAX_ORDER_ITEMS + 5 }, (_, index) => ({ listingId: index + 1, quantity: 1 }))
    expect(normalizeCart(raw)).toHaveLength(MAX_ORDER_ITEMS)
  })
})

describe('addCartItem', () => {
  it('同商品累加，最多到剩餘數量', () => {
    const first = addCartItem([], 1, 2, 3)
    expect(first).toMatchObject({ quantity: 2, capped: false, full: false })
    const second = addCartItem(first.cart, 1, 2, 3)
    expect(second).toMatchObject({ quantity: 3, capped: true })
    expect(second.cart).toEqual([{ listingId: 1, quantity: 3 }])
  })
  it('購物車種類已滿時不加入新商品', () => {
    const cart = Array.from({ length: MAX_ORDER_ITEMS }, (_, index) => ({ listingId: index + 1, quantity: 1 }))
    expect(addCartItem(cart, 999, 1, 3).full).toBe(true)
    expect(addCartItem(cart, 1, 1, 3).full).toBe(false)
  })
  it('沒有剩餘數量時不加入', () => {
    expect(addCartItem([], 1, 1, 0).cart).toEqual([])
  })
})

describe('購物車數量操作', () => {
  it('改數量、移除與總件數', () => {
    const cart = [{ listingId: 1, quantity: 2 }, { listingId: 2, quantity: 1 }]
    expect(setCartItemQuantity(cart, 1, 4)).toEqual([{ listingId: 1, quantity: 4 }, { listingId: 2, quantity: 1 }])
    expect(setCartItemQuantity(cart, 1, 0)).toEqual([{ listingId: 2, quantity: 1 }])
    expect(removeCartItem(cart, 2)).toEqual([{ listingId: 1, quantity: 2 }])
    expect(getCartCount(cart)).toBe(3)
  })
})

describe('reconcileCart', () => {
  it('買不到的商品移除，數量超過剩餘數量時調降', () => {
    const available = buildPublicListing({ quantity: 3, reserved: 1 })
    const offShelf = buildPublicListing({ status: ListingStatus.已下架 })
    const result = reconcileCart(
      [{ listingId: available.id, quantity: 5 }, { listingId: offShelf.id, quantity: 1 }, { listingId: 9999, quantity: 1 }],
      [available, offShelf],
    )
    expect(result.removed).toEqual([offShelf.id, 9999])
    expect(result.lines).toHaveLength(1)
    expect(result.lines[0]).toMatchObject({ quantity: 2, available: 2, capped: true })
    expect(result.cart).toEqual([{ listingId: available.id, quantity: 2 }])
  })
})
