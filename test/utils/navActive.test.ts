import { describe, it, expect } from 'vitest'
import { findActiveNavPath } from '@/utils/navActive'

const NAV_PATHS = ['/', '/shop', '/User/WishList', '/User/MyModel', '/User/MyModel/Shop']

describe('findActiveNavPath', () => {
  it('首頁只在完全相同時符合', () => {
    expect(findActiveNavPath(NAV_PATHS, '/')).toBe('/')
    expect(findActiveNavPath(NAV_PATHS, '/Gallery/3')).toBeNull()
    expect(findActiveNavPath(NAV_PATHS, '/login')).toBeNull()
  })

  it('子頁面也算符合上層項目', () => {
    expect(findActiveNavPath(NAV_PATHS, '/shop')).toBe('/shop')
    expect(findActiveNavPath(NAV_PATHS, '/shop/12')).toBe('/shop')
    expect(findActiveNavPath(NAV_PATHS, '/User/MyModel/ModelDetail-5')).toBe('/User/MyModel')
  })

  it('多個符合時取最長的路徑', () => {
    expect(findActiveNavPath(NAV_PATHS, '/User/MyModel/Shop')).toBe('/User/MyModel/Shop')
  })

  it('只比對完整路徑段，不比對字首', () => {
    expect(findActiveNavPath(NAV_PATHS, '/shopping')).toBeNull()
  })

  it('不分大小寫、忽略結尾斜線', () => {
    expect(findActiveNavPath(NAV_PATHS, '/user/wishlist/')).toBe('/User/WishList')
  })

  it('略過空路徑', () => {
    expect(findActiveNavPath(['', '/shop'], '/')).toBeNull()
  })
})
