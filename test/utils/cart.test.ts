import { describe, expect, it } from 'vitest'
import { ListingStatus } from '~/types/shop'
import { CART_TITLE_MAX_LENGTH, addCartItem, getCartAdjustedNotices, getCartCount, getCartListingStatus, isSameCart, normalizeCart, parseCartStatusIds, reconcileCart, removeCartItem, setCartItemQuantity } from '~/utils/cart'
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS } from '~/utils/order'
import { getListingTitle } from '~/utils/shopListing'
import { buildPublicListing } from '../fixtures/orders'
import { buildListing } from '../fixtures/shopListings'

describe('normalizeCart', () => {
  it('只留格式正確的項目，同商品合併並限制數量', () => {
    expect(normalizeCart('壞掉的資料')).toEqual([])
    expect(normalizeCart([{ listingId: 1, quantity: 2 }, { listingId: 1, quantity: 3 }, { listingId: 'x', quantity: 1 }, { listingId: 2, quantity: 0 }, null]))
      .toEqual([{ listingId: 1, quantity: 5 }])
    expect(normalizeCart([{ listingId: 1, quantity: 1000 }])).toEqual([{ listingId: 1, quantity: MAX_ITEM_QUANTITY }])
  })
  it('合併同一件商品時補上後面才有的名稱', () => {
    expect(normalizeCart([{ listingId: 1, quantity: 1 }, { listingId: 1, quantity: 1, title: '虎式' }])).toEqual([{ listingId: 1, quantity: 2, title: '虎式' }])
    expect(normalizeCart([{ listingId: 1, quantity: 1 }, { listingId: 1, quantity: 1 }])).toEqual([{ listingId: 1, quantity: 2 }])
  })
  it('最多保留 MAX_ORDER_ITEMS 種', () => {
    const raw = Array.from({ length: MAX_ORDER_ITEMS + 5 }, (_, index) => ({ listingId: index + 1, quantity: 1 }))
    expect(normalizeCart(raw)).toHaveLength(MAX_ORDER_ITEMS)
  })
  it('商品名稱只留字串並限制長度', () => {
    expect(normalizeCart([{ listingId: 1, quantity: 1, title: '  虎式  ' }, { listingId: 2, quantity: 1, title: 123 }, { listingId: 3, quantity: 1, title: 'x'.repeat(CART_TITLE_MAX_LENGTH + 10) }]))
      .toEqual([{ listingId: 1, quantity: 1, title: '虎式' }, { listingId: 2, quantity: 1 }, { listingId: 3, quantity: 1, title: 'x'.repeat(CART_TITLE_MAX_LENGTH) }])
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
  it('存入商品名稱，再次加入時更新成最新名稱', () => {
    const first = addCartItem([], 1, 1, 3, '舊名稱')
    expect(first.cart).toEqual([{ listingId: 1, quantity: 1, title: '舊名稱' }])
    expect(addCartItem(first.cart, 1, 1, 3, '新名稱').cart).toEqual([{ listingId: 1, quantity: 2, title: '新名稱' }])
    expect(addCartItem(first.cart, 1, 1, 3).cart).toEqual([{ listingId: 1, quantity: 2, title: '舊名稱' }])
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
    expect(result.cart).toEqual([{ listingId: available.id, quantity: 2, title: getListingTitle(available) }])
    expect(result.taken).toEqual([])
    expect(result.unavailable).toEqual([getListingTitle(offShelf), null])
  })
  it('被移除的商品依購物車狀態分成被搶先下單與已售完或下架，名稱優先用 server 回傳的', () => {
    const result = reconcileCart(
      [{ listingId: 9001, quantity: 1, title: '舊名稱' }, { listingId: 9002, quantity: 1, title: '已刪除的商品' }, { listingId: 9003, quantity: 1 }],
      [],
      [{ id: 9001, state: 'taken', title: '被搶走的商品' }, { id: 9002, state: 'unavailable', title: null }],
    )
    expect(result.removed).toEqual([9001, 9002, 9003])
    expect(result.taken).toEqual(['被搶走的商品'])
    expect(result.unavailable).toEqual(['已刪除的商品', null])
  })
  it('沒有購物車狀態時被移除的商品一律算已售完或下架', () => {
    const result = reconcileCart([{ listingId: 9001, quantity: 1, title: '虎式' }], [])
    expect(result.taken).toEqual([])
    expect(result.unavailable).toEqual(['虎式'])
  })
})

describe('getCartListingStatus', () => {
  it('上架中且有可買件數為 available', () => {
    expect(getCartListingStatus(1, buildListing({ title: '虎式', quantity: 3, reserved: 1 }))).toEqual({ id: 1, state: 'available', title: '虎式' })
  })
  it('上架中、可買件數為 0 且有保留件數為 taken', () => {
    expect(getCartListingStatus(1, buildListing({ title: '虎式', quantity: 2, reserved: 2 }))).toEqual({ id: 1, state: 'taken', title: '虎式' })
  })
  it('上架中但沒有保留件數、只是件數不足時為 unavailable', () => {
    const listing = buildListing({ title: '虎式', quantity: 3, reserved: 0 })
    expect(getCartListingStatus(1, { ...listing, purchaseInfo: { ...listing.purchaseInfo, amount: 0 } })).toEqual({ id: 1, state: 'unavailable', title: '虎式' })
  })
  it('已下架或不存在時為 unavailable，且不回傳名稱', () => {
    expect(getCartListingStatus(1, buildListing({ title: '未公開的商品', status: ListingStatus.已下架 }))).toEqual({ id: 1, state: 'unavailable', title: null })
    expect(getCartListingStatus(2, null)).toEqual({ id: 2, state: 'unavailable', title: null })
  })
})

describe('parseCartStatusIds', () => {
  it('解析逗號分隔的正整數並去重', () => {
    expect(parseCartStatusIds('3,1,3')).toEqual([3, 1])
  })
  it('格式不正確或超過上限回 null', () => {
    expect(parseCartStatusIds(undefined)).toBeNull()
    expect(parseCartStatusIds('')).toBeNull()
    expect(parseCartStatusIds('1,abc')).toBeNull()
    expect(parseCartStatusIds('1,0')).toBeNull()
    expect(parseCartStatusIds(['1'])).toBeNull()
    expect(parseCartStatusIds(Array.from({ length: MAX_ORDER_ITEMS + 1 }, (_, index) => index + 1).join(','))).toBeNull()
  })
})

describe('isSameCart', () => {
  it('比對 id、數量與名稱', () => {
    expect(isSameCart([{ listingId: 1, quantity: 1, title: '虎式' }], [{ listingId: 1, quantity: 1, title: '虎式' }])).toBe(true)
    expect(isSameCart([{ listingId: 1, quantity: 1 }], [{ listingId: 1, quantity: 1, title: '虎式' }])).toBe(false)
    expect(isSameCart([{ listingId: 1, quantity: 1 }], [{ listingId: 1, quantity: 2 }])).toBe(false)
    expect(isSameCart([{ listingId: 1, quantity: 1 }], [])).toBe(false)
  })
})

describe('getCartAdjustedNotices', () => {
  it('沒有移除或調降時回空陣列', () => {
    const listing = buildPublicListing({ quantity: 3 })
    expect(getCartAdjustedNotices(reconcileCart([{ listingId: listing.id, quantity: 1 }], [listing]))).toEqual([])
  })
  it('被搶先下單、下架、數量調降分別列出名稱', () => {
    const limited = buildPublicListing({ title: '剩一件的商品', quantity: 3, reserved: 2 })
    const result = reconcileCart(
      [
        { listingId: 9001, quantity: 1 },
        { listingId: 9002, quantity: 1, title: '已下架的商品' },
        { listingId: 9003, quantity: 1 },
        { listingId: limited.id, quantity: 2 },
      ],
      [limited],
      [{ id: 9001, state: 'taken', title: '被搶走的商品' }, { id: 9002, state: 'unavailable', title: null }, { id: 9003, state: 'unavailable', title: null }],
    )
    expect(getCartAdjustedNotices(result)).toEqual([
      '「被搶走的商品」已有人搶先下單，已從購物車移除；若對方未在期限內付款，商品會重新開放購買',
      '「已下架的商品」已售完或下架，已從購物車移除',
      '1 件商品已售完或下架，已從購物車移除',
      '「剩一件的商品」剩餘數量不足，已調整為 1 件',
    ])
  })
  it('購物車商品全部買不到時清空購物車並列出每一件', () => {
    const result = reconcileCart(
      [{ listingId: 9001, quantity: 1 }, { listingId: 9002, quantity: 1, title: '已刪除的商品' }],
      [],
      [{ id: 9001, state: 'taken', title: '被搶走的商品' }, { id: 9002, state: 'unavailable', title: null }],
    )
    expect(result.lines).toEqual([])
    expect(result.cart).toEqual([])
    expect(getCartAdjustedNotices(result)).toEqual([
      '「被搶走的商品」已有人搶先下單，已從購物車移除；若對方未在期限內付款，商品會重新開放購買',
      '「已刪除的商品」已售完或下架，已從購物車移除',
    ])
  })
})
