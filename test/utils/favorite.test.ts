import { describe, it, expect } from 'vitest'
import { favoriteCount, isFavoritedIn, adjustFavoriteCount, toggleFavoriteId, groupMostFavoritedByType } from '@/utils/favorite'
import type { Model } from '~/types/model'

function buildModel(count: number | undefined, overrides: Partial<Model> = {}): Model {
  return {
    favoriteCount: count,
    ...overrides,
  } as Model
}

describe('favorite', () => {
  describe('favoriteCount', () => {
    it('should return favoriteCount', () => {
      expect(favoriteCount(buildModel(2))).toBe(2)
    })

    it('should return 0 when favoriteCount is undefined', () => {
      expect(favoriteCount({} as Model)).toBe(0)
    })
  })

  describe('isFavoritedIn', () => {
    it('should check whether the model id is in my favorite ids', () => {
      expect(isFavoritedIn(3, [1, 3])).toBe(true)
      expect(isFavoritedIn(2, [1, 3])).toBe(false)
      expect(isFavoritedIn(2, [])).toBe(false)
    })
  })

  describe('adjustFavoriteCount', () => {
    it('should add or subtract one without going negative', () => {
      expect(adjustFavoriteCount(2, true)).toBe(3)
      expect(adjustFavoriteCount(2, false)).toBe(1)
      expect(adjustFavoriteCount(0, false)).toBe(0)
    })
  })

  describe('toggleFavoriteId', () => {
    it('should add or remove the id without duplicates', () => {
      expect(toggleFavoriteId([1, 2], 3, true)).toEqual([1, 2, 3])
      expect(toggleFavoriteId([1, 2], 2, true)).toEqual([1, 2])
      expect(toggleFavoriteId([1, 2], 2, false)).toEqual([1])
      expect(toggleFavoriteId([1], 5, false)).toEqual([1])
    })
  })

  describe('groupMostFavoritedByType', () => {
    it('should group models by type and keep given order', () => {
      const tank1 = buildModel(2, { id: 1, type: '戰車' as any })
      const tank2 = buildModel(1, { id: 2, type: '戰車' as any })
      const plane1 = buildModel(1, { id: 3, type: '飛機' as any })
      const result = groupMostFavoritedByType([tank1, tank2, plane1], ['戰車', '飛機'])
      expect(result).toEqual([
        { key: '戰車', label: '人氣戰車', items: [tank1, tank2] },
        { key: '飛機', label: '人氣飛機', items: [plane1] },
      ])
    })

    it('should exclude types with no models', () => {
      const tank1 = buildModel(1, { id: 1, type: '戰車' as any })
      const result = groupMostFavoritedByType([tank1], ['戰車', '飛機', '船艦'])
      expect(result.map((category) => category.key)).toEqual(['戰車'])
    })

    it('should respect the limit per type', () => {
      const tanks = [1, 2, 3].map((id) => buildModel(1, { id, type: '戰車' as any }))
      const result = groupMostFavoritedByType(tanks, ['戰車'], 2)
      expect(result[0].items.map((model) => model.id)).toEqual([1, 2])
    })

    it('should return an empty array when there are no models', () => {
      expect(groupMostFavoritedByType([], ['戰車', '飛機'])).toEqual([])
    })
  })
})
