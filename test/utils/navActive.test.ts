import { describe, it, expect } from 'vitest'
import { findActiveNavPath } from '@/utils/navActive'

const NAV_PATHS = ['/', '/shop', '/User/WishList', '/User/MyModel', '/User/MyModel/Shop']

describe('findActiveNavPath', () => {
  it('首頁只在完全相同時符合', () => {
    expect(findActiveNavPath(NAV_PATHS, '/')).toBe('/')
    expect(findActiveNavPath(NAV_PATHS, '/Gallery/3')).toBeNull()
    expect(findActiveNavPath(NAV_PATHS, '/login')).toBeNull()
  })

  it('子頁面不點亮上層項目', () => {
    expect(findActiveNavPath(NAV_PATHS, '/shop')).toBe('/shop')
    expect(findActiveNavPath(NAV_PATHS, '/shop/12')).toBeNull()
    expect(findActiveNavPath(NAV_PATHS, '/User/MyModel/ModelDetail-5')).toBeNull()
  })

  it('上下層都是導覽項目時只點亮目前那個', () => {
    expect(findActiveNavPath(NAV_PATHS, '/User/MyModel')).toBe('/User/MyModel')
    expect(findActiveNavPath(NAV_PATHS, '/User/MyModel/Shop')).toBe('/User/MyModel/Shop')
  })

  it('不分大小寫、忽略結尾斜線', () => {
    expect(findActiveNavPath(NAV_PATHS, '/user/wishlist/')).toBe('/User/WishList')
  })

  it('略過空路徑', () => {
    expect(findActiveNavPath(['', '/shop'], '/')).toBeNull()
  })
})
