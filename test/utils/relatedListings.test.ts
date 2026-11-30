import { describe, it, expect } from 'vitest'
import { getListingFavoriteModel, pickOtherListings, pickRelatedListings, seededPick } from '@/utils/relatedListings'
import { buildListing } from '../fixtures/shopListings'
import type { Model } from '~/types/model'

function withModel(overrides: Partial<Model>) {
  const listing = buildListing()
  return { ...listing, model: { ...listing.model, ...overrides } as Model }
}

describe('relatedListings', () => {
  describe('getListingFavoriteModel', () => {
    it('should prefer the store model and fall back to listing model', () => {
      const listing = buildListing()
      const store = { ...listing.model, favorites: [{ userId: 'u1' }] } as Model
      expect(getListingFavoriteModel(listing, [store])).toBe(store)
      expect(getListingFavoriteModel(listing, [])).toBe(listing.model)
    })
  })

  describe('seededPick', () => {
    const items = Array.from({ length: 20 }, (_, i) => i)

    it('should return the same result for the same seed (SSR and client consistent)', () => {
      expect(seededPick(items, 8, 12345)).toEqual(seededPick(items, 8, 12345))
    })

    it('should return different orders for different seeds', () => {
      expect(seededPick(items, 8, 1)).not.toEqual(seededPick(items, 8, 2))
    })

    it('should pick unique items within limit and not mutate input', () => {
      const result = seededPick(items, 8, 99)
      expect(result).toHaveLength(8)
      expect(new Set(result).size).toBe(8)
      expect(items).toEqual(Array.from({ length: 20 }, (_, i) => i))
    })
  })

  describe('pickRelatedListings', () => {
    it('should only pick listings with the same field value excluding current, limited', () => {
      const current = withModel({ type: '戰車' as Model['type'] })
      const same = [1, 2, 3].map(() => withModel({ type: '戰車' as Model['type'] }))
      const other = withModel({ type: '飛機' as Model['type'] })
      const result = pickRelatedListings([current, ...same, other], current, 'type', 7, 2)
      expect(result).toHaveLength(2)
      result.forEach(listing => {
        expect(listing.model.type).toBe('戰車')
        expect(listing.id).not.toBe(current.id)
      })
    })

    it('should return empty when current has no value for the field', () => {
      const current = withModel({ brand: undefined })
      const listing = withModel({ brand: undefined })
      expect(pickRelatedListings([current, listing], current, 'brand', 1)).toEqual([])
    })
  })

  describe('pickOtherListings', () => {
    it('should exclude current and limit', () => {
      const current = buildListing()
      const others = [buildListing(), buildListing(), buildListing()]
      const result = pickOtherListings([current, ...others], current, 3, 2)
      expect(result).toHaveLength(2)
      expect(result.map(l => l.id)).not.toContain(current.id)
    })
  })
})
