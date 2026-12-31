import { describe, it, expect } from 'vitest'
import { isOwnerOnlyPath, isMemberOnlyPath, isRestrictedPath } from '@/utils/restrictedRoutes'

describe('restrictedRoutes', () => {
  it('should treat my-model admin pages as owner only', () => {
    expect(isOwnerOnlyPath('/User/MyModel')).toBe(true)
    expect(isOwnerOnlyPath('/User/MyModel/Shop')).toBe(true)
    expect(isOwnerOnlyPath('/User/MyModel/ModelDetail-3')).toBe(true)
    expect(isOwnerOnlyPath('/shop/3')).toBe(false)
  })

  it('should match restricted pages regardless of letter case', () => {
    expect(isOwnerOnlyPath('/user/mymodel/shop')).toBe(true)
    expect(isOwnerOnlyPath('/USER/MYMODEL')).toBe(true)
    expect(isMemberOnlyPath('/user/wishlist')).toBe(true)
    expect(isMemberOnlyPath('/SHOP/CHECKOUT')).toBe(true)
  })

  it('should treat the wish list as member only', () => {
    expect(isMemberOnlyPath('/User/WishList')).toBe(true)
    expect(isMemberOnlyPath('/Gallery/3')).toBe(false)
  })

  it('should treat checkout and orders as member only, but not the cart', () => {
    expect(isMemberOnlyPath('/shop/checkout')).toBe(true)
    expect(isMemberOnlyPath('/shop/order/261226-ABCDEFGH')).toBe(true)
    expect(isMemberOnlyPath('/User/Orders')).toBe(true)
    expect(isMemberOnlyPath('/User/Coupons')).toBe(true)
    expect(isMemberOnlyPath('/user/coupons')).toBe(true)
    expect(isMemberOnlyPath('/User/Gifts')).toBe(true)
    expect(isMemberOnlyPath('/User/Gifts/3')).toBe(true)
    expect(isMemberOnlyPath('/User/Profile')).toBe(true)
    expect(isMemberOnlyPath('/shop/cart')).toBe(false)
    expect(isMemberOnlyPath('/shop/checkoutx')).toBe(false)
  })

  it('should only restrict owner or member pages', () => {
    expect(isRestrictedPath('/User/MyModel/Shop')).toBe(true)
    expect(isRestrictedPath('/User/WishList')).toBe(true)
    expect(isRestrictedPath('/')).toBe(false)
    expect(isRestrictedPath('/shop')).toBe(false)
    expect(isRestrictedPath('/shop/12')).toBe(false)
    expect(isRestrictedPath('/Gallery/5')).toBe(false)
  })
})
