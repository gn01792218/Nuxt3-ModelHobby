import { describe, it, expect } from 'vitest'
import { keepFirstGalleryImage, toPublicModelListItem, withFavoriteCount } from '@/utils/publicModelList'

describe('publicModelList', () => {
  it('withFavoriteCount 把 _count 換成收藏數，不留 _count', () => {
    expect(withFavoriteCount({ id: 1, _count: { favorites: 3 } })).toEqual({ id: 1, favoriteCount: 3 })
    expect(withFavoriteCount({ id: 2 })).toEqual({ id: 2, favoriteCount: 0 })
  })

  it('keepFirstGalleryImage 只留第一張完成照', () => {
    expect(keepFirstGalleryImage({ id: 1, gallery: ['a', 'b', 'c'] })).toEqual({ id: 1, gallery: ['a'] })
    expect(keepFirstGalleryImage({ id: 2, gallery: [] })).toEqual({ id: 2, gallery: [] })
    expect(keepFirstGalleryImage({ id: 3, gallery: null })).toEqual({ id: 3, gallery: [] })
  })

  it('toPublicModelListItem 不帶收藏者，每筆完成作品只留第一張', () => {
    const item = toPublicModelListItem({
      id: 1,
      _count: { favorites: 2 },
      finish_infos: [{ id: 10, gallery: ['a', 'b'] }, { id: 11, gallery: [] }],
    })
    expect(item).toEqual({ id: 1, favoriteCount: 2, finish_infos: [{ id: 10, gallery: ['a'] }, { id: 11, gallery: [] }] })
    expect(JSON.stringify(item)).not.toContain('userId')
  })
})
