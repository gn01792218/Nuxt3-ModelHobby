import { describe, it, expect } from 'vitest'
import { listingToHighlightItem, modelToHighlightItem } from '@/utils/highlight'
import { buildListing } from '../fixtures/shopListings'
import type { Model } from '~/types/model'
import { SalesPlatform } from '~/types/shop'
import { toPublicListing } from '@/utils/shopListing'

describe('highlight', () => {
  describe('modelToHighlightItem', () => {
    it('should link to gallery and use display name', () => {
      const model = { id: 3, name_zh: '中文名', display_name: '展示名' } as Model
      expect(modelToHighlightItem(model)).toEqual({
        key: 'model-3',
        model,
        title: '展示名',
        to: '/Gallery/3',
      })
    })

    it('should add shop link when the model has a sale listing', () => {
      const model = { id: 3, name_zh: '中文名' } as Model
      expect(modelToHighlightItem(model, { id: 12, price: 1000, platformPrices: [] }).saleTo).toBe('/shop/12')
      expect(modelToHighlightItem(model)).not.toHaveProperty('saleTo')
    })

    it('should add platform compare only when the sale listing has compare prices', () => {
      const model = { id: 3, name_zh: '中文名' } as Model
      const platformPrices = [{ platform: SalesPlatform.蝦皮, price: 1100 }]
      expect(modelToHighlightItem(model, { id: 12, price: 1000, platformPrices }).compare).toEqual({ price: 1000, platformPrices })
      expect(modelToHighlightItem(model, { id: 12, price: 1000, platformPrices: [] })).not.toHaveProperty('compare')
    })
  })

  describe('listingToHighlightItem', () => {
    it('should link to shop page with price, first photo and the store model (with favorites)', () => {
      const listing = buildListing({ id: 9, imgs: ['a.webp', 'b.webp'], price: 1200 })
      const storeModel = { ...listing.model, favorites: [{ userId: 'u1' }] } as Model
      const item = listingToHighlightItem(listing, [storeModel])
      expect(item.key).toBe('listing-9')
      expect(item.to).toBe('/shop/9')
      expect(item.imgSrc).toBe('a.webp')
      expect(item.price).toBe(1200)
      expect(item.saleTo).toBe('/shop/9')
      expect(item.model).toBe(storeModel)
      expect(item).not.toHaveProperty('compare')
    })

    it('should add platform compare when the listing has compare prices', () => {
      const platformPrices = [{ platform: SalesPlatform.蝦皮, price: 1300 }]
      const listing = { ...toPublicListing(buildListing({ price: 1200 }), {}), platformPrices }
      expect(listingToHighlightItem(listing, []).compare).toEqual({ price: 1200, platformPrices })
    })

    it('should fall back to listing model when store has no matching model', () => {
      const listing = buildListing({ imgs: [] })
      const item = listingToHighlightItem(listing, [])
      expect(item.model).toBe(listing.model)
      expect(item.imgSrc).toBeUndefined()
    })
  })
})
