import { describe, it, expect } from 'vitest'
import { pickRelatedModels } from '@/utils/relatedModels'
import type { Model } from '~/types/model'

function buildModel(overrides: Partial<Model> = {}): Model {
  return { favoriteCount: 0, ...overrides } as Model
}

describe('relatedModels', () => {
  describe('pickRelatedModels', () => {
    it('should return models sharing the same field value, excluding itself', () => {
      const current = buildModel({ id: 1, type: '戰車' as any })
      const same = buildModel({ id: 2, type: '戰車' as any })
      const other = buildModel({ id: 3, type: '飛機' as any })
      const models = [current, same, other]

      const result = pickRelatedModels(models, current, 'type', 1)

      expect(result).toEqual([same])
    })

    it('should respect the limit', () => {
      const current = buildModel({ id: 1, type: '戰車' as any })
      const models = [current, ...[2, 3, 4].map((id) => buildModel({ id, type: '戰車' as any }))]

      const result = pickRelatedModels(models, current, 'type', 1, 2)

      expect(result).toHaveLength(2)
    })

    it('should return the same result for the same seed (SSR and client consistent)', () => {
      const current = buildModel({ id: 1, type: '戰車' as any })
      const models = [current, ...Array.from({ length: 20 }, (_, i) => buildModel({ id: i + 2, type: '戰車' as any }))]

      const first = pickRelatedModels(models, current, 'type', 42, 5).map((model) => model.id)
      const second = pickRelatedModels(models, current, 'type', 42, 5).map((model) => model.id)

      expect(first).toEqual(second)
      expect(pickRelatedModels(models, current, 'type', 43, 5).map((model) => model.id)).not.toEqual(first)
    })

    it('should return an empty array when currentModel does not have the field', () => {
      const current = buildModel({ id: 1 })
      const models = [current, buildModel({ id: 2, type: '戰車' as any })]

      expect(pickRelatedModels(models, current, 'type', 1)).toEqual([])
    })

    it('should return an empty array when currentModel is undefined', () => {
      const models = [buildModel({ id: 1, type: '戰車' as any })]
      expect(pickRelatedModels(models, undefined, 'type', 1)).toEqual([])
    })

    it('should return an empty array when there is no match', () => {
      const current = buildModel({ id: 1, brand: 'Tamiya' as any })
      const models = [current, buildModel({ id: 2, brand: 'Bandai' as any })]
      expect(pickRelatedModels(models, current, 'brand', 1)).toEqual([])
    })
  })
})
