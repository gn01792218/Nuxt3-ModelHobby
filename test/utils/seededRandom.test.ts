import { describe, it, expect } from 'vitest'
import { createRandomSeed, seededPick } from '@/utils/seededRandom'

describe('seededRandom', () => {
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

    it('should return all items when count exceeds length', () => {
      expect(seededPick([1, 2, 3], 10, 5).sort()).toEqual([1, 2, 3])
    })

    it('should return an empty array when input is empty', () => {
      expect(seededPick([], 5, 1)).toEqual([])
    })
  })

  describe('createRandomSeed', () => {
    it('should return an unsigned 32-bit integer', () => {
      const seed = createRandomSeed()
      expect(Number.isInteger(seed)).toBe(true)
      expect(seed).toBeGreaterThanOrEqual(0)
      expect(seed).toBeLessThan(2 ** 32)
    })
  })
})
