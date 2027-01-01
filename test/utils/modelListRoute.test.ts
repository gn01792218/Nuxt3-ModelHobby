import { describe, it, expect } from 'vitest'
import { needsModelListOnServer } from '@/utils/modelListRoute'

describe('needsModelListOnServer', () => {
  it('首頁、作品展示頁、創作者頁要在 SSR 載入清單（不分大小寫）', () => {
    for (const path of ['/', '/?brand=x', '/Gallery/12', '/gallery/12', '/creator', '/creator/', '/creator/abc']) {
      expect(needsModelListOnServer(path), path).toBe(true)
    }
  })

  it('其他頁面不在 SSR 載入', () => {
    for (const path of ['/login', '/terms', '/privacy', '/gift/new-year', '/kit/abc', '/shop', '/shop/3', '/shop/order/A1', '/User/WishList', '/User/MyModel', '/creators', '/galleryx']) {
      expect(needsModelListOnServer(path), path).toBe(false)
    }
  })
})
