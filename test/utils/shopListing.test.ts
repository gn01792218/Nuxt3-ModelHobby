import { describe, it, expect } from 'vitest'
import {
  getReservationConflict,
  getSyncedListingQuantity,
  canListPurchaseInfo,
  getListingTitle,
  getListingAvailable,
  isListingPurchasable,
  validateListingInput,
  isValidListingStatus,
  getListablePurchaseInfos,
  toListingForm,
  sortListings,
  getListingStatusBadgeColor,
  toPublicListing,
  getListingImages,
  getListingAuthors,
  getListingVideos,
  toBatchEditListingForm,
  getLowestPriceListingByModel,
  toBatchListingForm,
  parseCoinRewardInput,
  getCoinRewardPlaceholder,
} from '@/utils/shopListing'
import { ModelStatus, type Model } from '~/types/model'
import { ListingSort, ListingStatus, PriceRuleMode, SalesPlatform } from '~/types/shop'
import { buildListing } from '../fixtures/shopListings'
import { myModels, unFinished, mixed, allCompleted, unStockInAndUnFinished } from '../fixtures/myModels'

describe('shopListing', () => {
  describe('canListPurchaseInfo', () => {
    it('should allow 未組裝, 已組裝, 完成品 but not 未入庫 or 已賣出', () => {
      expect(canListPurchaseInfo({ status: ModelStatus.未組裝 })).toBe(true)
      expect(canListPurchaseInfo({ status: ModelStatus.已組裝 })).toBe(true)
      expect(canListPurchaseInfo({ status: ModelStatus.完成品 })).toBe(true)
      expect(canListPurchaseInfo({ status: ModelStatus.未入庫 })).toBe(false)
      expect(canListPurchaseInfo({ status: ModelStatus.已賣出 })).toBe(false)
    })
  })

  describe('getListingTitle', () => {
    it('should use custom title first, then model display name, then name_zh', () => {
      expect(getListingTitle(buildListing({ title: '  自訂標題 ' }))).toBe('自訂標題')
      expect(getListingTitle(buildListing({ title: '', model: { name_zh: '虎式', display_name: '虎式展示' } as Model }))).toBe('虎式展示')
      expect(getListingTitle(buildListing({ title: null, model: { name_zh: '虎式' } as Model }))).toBe('虎式')
    })
  })

  describe('getListingAvailable', () => {
    it('should subtract reserved from quantity', () => {
      expect(getListingAvailable(buildListing({ quantity: 3, reserved: 1 }))).toBe(2)
    })

    it('should be capped by the purchase info amount', () => {
      const listing = buildListing({ quantity: 3, reserved: 1, purchaseInfo: { id: 1, status: ModelStatus.未組裝, amount: 2 } })
      expect(getListingAvailable(listing)).toBe(1)
    })

    it('should keep availability when the purchase info changes to another listable status', () => {
      const listing = buildListing({ quantity: 3, purchaseInfo: { id: 1, status: ModelStatus.已組裝, amount: 3 } })
      expect(getListingAvailable(listing)).toBe(3)
    })

    it('should be 0 when the purchase info becomes 已賣出', () => {
      const listing = buildListing({ purchaseInfo: { id: 1, status: ModelStatus.已賣出, amount: 3 } })
      expect(getListingAvailable(listing)).toBe(0)
    })

    it('should never be negative', () => {
      expect(getListingAvailable(buildListing({ quantity: 1, reserved: 3 }))).toBe(0)
    })
  })

  describe('isListingPurchasable', () => {
    it('should require 上架中 and remaining quantity', () => {
      expect(isListingPurchasable(buildListing())).toBe(true)
      expect(isListingPurchasable(buildListing({ status: ListingStatus.已下架 }))).toBe(false)
      expect(isListingPurchasable(buildListing({ quantity: 2, reserved: 2 }))).toBe(false)
    })
  })

  describe('validateListingInput', () => {
    const purchaseInfo = { status: ModelStatus.未組裝, amount: 3 }
    const valid = { price: 1000, shopeePrice: null, quantity: 2, status: ListingStatus.上架中 }

    it('should accept valid input', () => {
      expect(validateListingInput(valid, purchaseInfo)).toBeNull()
      expect(validateListingInput({ ...valid, quantity: 3 }, purchaseInfo)).toBeNull()
    })

    it('should reject non-positive or non-integer price', () => {
      expect(validateListingInput({ ...valid, price: 0 }, purchaseInfo)).not.toBeNull()
      expect(validateListingInput({ ...valid, price: 99.5 }, purchaseInfo)).not.toBeNull()
      expect(validateListingInput({ ...valid, price: NaN }, purchaseInfo)).not.toBeNull()
    })

    it('should accept empty shopee price and reject invalid manual shopee price', () => {
      expect(validateListingInput({ ...valid, shopeePrice: 1200 }, purchaseInfo)).toBeNull()
      expect(validateListingInput({ ...valid, shopeePrice: 0 }, purchaseInfo)).toContain('蝦皮售價')
      expect(validateListingInput({ ...valid, shopeePrice: 10.5 }, purchaseInfo)).toContain('蝦皮售價')
      expect(validateListingInput({ ...valid, shopeePrice: 500000 }, purchaseInfo)).toContain('蝦皮售價')
    })

    it('should accept empty or non-negative integer coin reward', () => {
      expect(validateListingInput({ ...valid, coinReward: null }, purchaseInfo)).toBeNull()
      expect(validateListingInput({ ...valid, coinReward: 0 }, purchaseInfo)).toBeNull()
      expect(validateListingInput({ ...valid, coinReward: 50 }, purchaseInfo)).toBeNull()
      expect(validateListingInput({ ...valid, coinReward: -1 }, purchaseInfo)).toContain('回饋模幣')
      expect(validateListingInput({ ...valid, coinReward: 1.5 }, purchaseInfo)).toContain('回饋模幣')
      expect(validateListingInput({ ...valid, coinReward: NaN }, purchaseInfo)).toContain('回饋模幣')
      expect(validateListingInput({ ...valid, coinReward: 100_001 }, purchaseInfo)).toContain('回饋模幣')
    })

    it('should reject quantity out of range', () => {
      expect(validateListingInput({ ...valid, quantity: 0 }, purchaseInfo)).not.toBeNull()
      expect(validateListingInput({ ...valid, quantity: 4 }, purchaseInfo)).not.toBeNull()
      expect(validateListingInput({ ...valid, quantity: 1.5 }, purchaseInfo)).not.toBeNull()
    })

    it('should allow quantity over purchase info amount when not 上架中 (e.g. 下架 after split)', () => {
      expect(validateListingInput({ ...valid, quantity: 4, status: ListingStatus.已下架 }, purchaseInfo)).toBeNull()
      expect(validateListingInput({ ...valid, quantity: 4, status: ListingStatus.已售完 }, purchaseInfo)).toBeNull()
    })

    it('should reject quantity lower than reserved', () => {
      expect(validateListingInput({ ...valid, quantity: 1 }, purchaseInfo, 2)).not.toBeNull()
      expect(validateListingInput({ ...valid, quantity: 2 }, purchaseInfo, 2)).toBeNull()
    })

    it('should reject 上架中 when purchase info status is not listable, but allow 已下架', () => {
      const unStockIn = { status: ModelStatus.未入庫, amount: 3 }
      expect(validateListingInput(valid, unStockIn)).not.toBeNull()
      expect(validateListingInput({ ...valid, status: ListingStatus.已下架 }, unStockIn)).toBeNull()
    })

    it('should reject invalid status', () => {
      expect(validateListingInput({ ...valid, status: 99 as ListingStatus }, purchaseInfo)).not.toBeNull()
    })
  })

  describe('isValidListingStatus', () => {
    it('should accept only defined statuses', () => {
      expect(isValidListingStatus(ListingStatus.已售完)).toBe(true)
      expect(isValidListingStatus(3)).toBe(false)
      expect(isValidListingStatus('0')).toBe(false)
    })
  })

  describe('getListablePurchaseInfos', () => {
    it('should list 未組裝/已組裝/完成品 purchase infos that are not listed yet', () => {
      const result = getListablePurchaseInfos(myModels, [])
      const ids = result.map(item => item.purchaseInfo.id)
      expect(ids).toEqual([
        unFinished.purchase_infos![0].id,
        mixed.purchase_infos![0].id,
        mixed.purchase_infos![2].id,
        allCompleted.purchase_infos![0].id,
        unStockInAndUnFinished.purchase_infos![1].id,
      ])
      expect(result[0].model).toBe(unFinished)
    })

    it('should exclude purchase infos already listed', () => {
      const listedId = unFinished.purchase_infos![0].id
      const ids = getListablePurchaseInfos(myModels, [listedId]).map(item => item.purchaseInfo.id)
      expect(ids).not.toContain(listedId)
      expect(ids).toHaveLength(4)
    })
  })

  describe('toListingForm', () => {
    it('should keep editable fields and drop relations', () => {
      const listing = buildListing({ title: '標題', imgs: ['a.webp'], videos: ['dQw4w9WgXcQ'], meetupOnly: true, shopeePrice: 1200, coinReward: 20 })
      const form = toListingForm(listing)
      expect(form).toEqual({
        purchaseInfoId: listing.purchaseInfoId,
        title: '標題',
        price: listing.price,
        shopeePrice: 1200,
        coinReward: 20,
        quantity: listing.quantity,
        description: null,
        imgs: ['a.webp'],
        videos: ['dQw4w9WgXcQ'],
        meetupOnly: true,
        alsoOnShopee: false,
        status: ListingStatus.上架中,
      })
    })

    it('should use null coin reward (site-wide percent) when not set', () => {
      expect(toListingForm(buildListing()).coinReward).toBeNull()
    })
  })

  describe('parseCoinRewardInput', () => {
    it('should treat blank as site-wide percent and keep numbers for validation', () => {
      expect(parseCoinRewardInput('')).toBeNull()
      expect(parseCoinRewardInput('  ')).toBeNull()
      expect(parseCoinRewardInput(null)).toBeNull()
      expect(parseCoinRewardInput(0)).toBe(0)
      expect(parseCoinRewardInput('15')).toBe(15)
      expect(parseCoinRewardInput('abc')).toBeNaN()
    })
  })

  describe('getCoinRewardPlaceholder', () => {
    it('should show the estimated reward from current price and site-wide percent', () => {
      expect(getCoinRewardPlaceholder(1500, 1)).toBe('留空依全站 1%，約 15 模幣')
      expect(getCoinRewardPlaceholder('999', 1)).toBe('留空依全站 1%，約 9 模幣')
      expect(getCoinRewardPlaceholder('', 2)).toBe('留空依全站 2%')
      expect(getCoinRewardPlaceholder(1500, 1, true)).toBe('留空 15 模幣')
      expect(getCoinRewardPlaceholder(1500, 0.5)).toBe('留空依全站 0.5%，約 7 模幣')
      expect(getCoinRewardPlaceholder(1500, 0)).toBe('留空不回饋')
      expect(getCoinRewardPlaceholder(1500, 0, true)).toBe('留空不回饋')
      expect(getCoinRewardPlaceholder(0, 1, true)).toBe('依全站比例')
    })
  })

  describe('getLowestPriceListingByModel', () => {
    it('should keep the lowest price listing per model', () => {
      const a1 = buildListing({ modelId: 1, price: 800 })
      const a2 = buildListing({ modelId: 1, price: 500 })
      const b = buildListing({ modelId: 2, price: 1200 })
      const result = getLowestPriceListingByModel([a1, a2, b])
      expect(result.get(1)).toBe(a2)
      expect(result.get(2)).toBe(b)
      expect(result.get(3)).toBeUndefined()
    })
  })

  describe('getListingImages', () => {
    it('should prefer real photos', () => {
      const listing = buildListing({ imgs: ['real.webp'] })
      listing.purchaseInfo.finishInfo = { id: 1, gallery: ['finish.webp'] }
      expect(getListingImages(listing)).toEqual(['real.webp'])
    })

    it('should fall back to the linked finish info gallery', () => {
      const listing = buildListing({ imgs: [] })
      listing.purchaseInfo.finishInfo = { id: 1, gallery: ['finish.webp'] }
      expect(getListingImages(listing)).toEqual(['finish.webp'])
    })

    it('should not use other finish infos of the model when not linked', () => {
      const listing = buildListing({ imgs: [] })
      listing.model.finish_infos = [{ id: 9, gallery: ['other.webp'] }] as any
      expect(getListingImages(listing)).toEqual([])
    })
  })

  describe('getListingAuthors', () => {
    const creators = [{ id: 1, slug: 'main', name: '站長', avatarUrl: '', bannerUrl: '' }, { id: 2, slug: 'guest', name: '客座', avatarUrl: '', bannerUrl: '' }]

    it('uses the author of the linked finish info', () => {
      const listing = buildListing()
      listing.purchaseInfo.finishInfo = { id: 1, gallery: ['finish.webp'], creatorId: 2, authorName: null }
      expect(getListingAuthors(listing, creators).map(author => author.name)).toEqual(['客座'])
      listing.purchaseInfo.finishInfo = { id: 1, gallery: ['finish.webp'], creatorId: null, authorName: '委託上色' }
      expect(getListingAuthors(listing, creators).map(author => author.name)).toEqual(['委託上色'])
    })

    it('falls back to the default creator when the linked finish info has no author', () => {
      const listing = buildListing()
      listing.purchaseInfo.finishInfo = { id: 1, gallery: ['finish.webp'] }
      expect(getListingAuthors(listing, creators).map(author => author.name)).toEqual(['站長'])
    })

    it('has no author when not linked or the linked finish info has no photos', () => {
      const listing = buildListing()
      listing.model.finish_infos = [{ id: 9, gallery: ['other.webp'], creatorId: 2 }] as any
      expect(getListingAuthors(listing, creators)).toEqual([])
      listing.purchaseInfo.finishInfo = { id: 1, gallery: [], creatorId: 2 }
      expect(getListingAuthors(listing, creators)).toEqual([])
    })
  })

  describe('getListingVideos', () => {
    it('should prefer the listing videos, then the linked finish info videos', () => {
      const listing = buildListing({ videos: ['listingVid1'] })
      listing.purchaseInfo.finishInfo = { id: 1, gallery: [], videos: ['finishVid01'] }
      expect(getListingVideos(listing)).toEqual(['listingVid1'])
      listing.videos = []
      expect(getListingVideos(listing)).toEqual(['finishVid01'])
    })

    it('should return empty when neither has videos', () => {
      const listing = buildListing({})
      listing.purchaseInfo.finishInfo = { id: 1, gallery: ['finish.webp'] }
      expect(getListingVideos(listing)).toEqual([])
    })
  })

  describe('toPublicListing', () => {
    it('should drop owner-only fields but keep fields needed for available count', () => {
      const listing = buildListing({ alsoOnShopee: true, quantity: 2, reserved: 1 })
      const result = toPublicListing(listing, {})
      expect(result).not.toHaveProperty('alsoOnShopee')
      expect(result).not.toHaveProperty('purchaseInfoId')
      expect(result).not.toHaveProperty('shopeePrice')
      expect(result).toMatchObject({ id: listing.id, quantity: 2, reserved: 1, purchaseInfo: listing.purchaseInfo })
      expect(listing).toHaveProperty('alsoOnShopee', true)
    })

    it('should expose only the computed platform compare prices, not the manual price or rule', () => {
      const rules = { [SalesPlatform.蝦皮]: { mode: PriceRuleMode.倍率, value: 1.1 } }
      expect(toPublicListing(buildListing({ alsoOnShopee: true, price: 1000 }), rules).platformPrices).toEqual([{ platform: SalesPlatform.蝦皮, price: 1100 }])
      expect(toPublicListing(buildListing({ alsoOnShopee: false, price: 1000 }), rules).platformPrices).toEqual([])
    })
  })

  describe('getListingStatusBadgeColor', () => {
    it('should map 上架中 to green, 已售完 to gray, 已下架 to ochre', () => {
      expect(getListingStatusBadgeColor(ListingStatus.上架中)).toBe('green')
      expect(getListingStatusBadgeColor(ListingStatus.已售完)).toBe('gray')
      expect(getListingStatusBadgeColor(ListingStatus.已下架)).toBe('ochre')
    })
  })

  describe('sortListings', () => {
    const older = buildListing({ price: 500, createdAt: '2026-10-01T00:00:00.000Z' })
    const newer = buildListing({ price: 1500, createdAt: '2026-11-15T00:00:00.000Z' })
    const middle = buildListing({ price: 1000, createdAt: '2026-11-01T00:00:00.000Z' })
    const listings = [older, newer, middle]

    it('should sort by newest first', () => {
      expect(sortListings(listings, ListingSort.最新上架)).toEqual([newer, middle, older])
    })

    it('should sort by price', () => {
      expect(sortListings(listings, ListingSort.價格低到高)).toEqual([older, middle, newer])
      expect(sortListings(listings, ListingSort.價格高到低)).toEqual([newer, middle, older])
    })

    it('should not mutate the input', () => {
      sortListings(listings, ListingSort.價格低到高)
      expect(listings).toEqual([older, newer, middle])
    })
  })
  describe('toBatchEditListingForm', () => {
    const item = { id: 1, price: 900, shopeePrice: null, coinReward: 0, quantity: 2, meetupOnly: true, alsoOnShopee: true, status: ListingStatus.已下架 }

    it('should keep title, photos, videos and description when description is not replaced', () => {
      const listing = buildListing({ title: '標題', description: '<p>原描述</p>', imgs: ['a.webp'], videos: ['dQw4w9WgXcQ'] })
      expect(toBatchEditListingForm(listing, item, undefined)).toEqual({
        purchaseInfoId: listing.purchaseInfoId,
        title: '標題',
        price: 900,
        shopeePrice: null,
        coinReward: 0,
        quantity: 2,
        description: '<p>原描述</p>',
        imgs: ['a.webp'],
        videos: ['dQw4w9WgXcQ'],
        meetupOnly: true,
        alsoOnShopee: true,
        status: ListingStatus.已下架,
      })
    })

    it('should replace description when given, including clearing it', () => {
      const listing = buildListing({ description: '<p>原描述</p>' })
      expect(toBatchEditListingForm(listing, item, '<p>新描述</p>').description).toBe('<p>新描述</p>')
      expect(toBatchEditListingForm(listing, item, null).description).toBeNull()
    })

    it('should keep sold-out status', () => {
      const listing = buildListing({ status: ListingStatus.已售完 })
      expect(toBatchEditListingForm(listing, { ...item, status: ListingStatus.上架中 }, undefined).status).toBe(ListingStatus.已售完)
    })
  })

  describe('toBatchListingForm', () => {
    it('should merge shared description and status without title or photos', () => {
      const item = { purchaseInfoId: 7, price: 1500, shopeePrice: 1700, coinReward: null, quantity: 2, meetupOnly: true, alsoOnShopee: true }
      expect(toBatchListingForm(item, { description: '<p>描述</p>', status: ListingStatus.已下架 })).toEqual({
        purchaseInfoId: 7,
        title: null,
        price: 1500,
        shopeePrice: 1700,
        coinReward: null,
        quantity: 2,
        description: '<p>描述</p>',
        imgs: [],
        videos: [],
        meetupOnly: true,
        alsoOnShopee: true,
        status: ListingStatus.已下架,
      })
    })

    it('should use null when description is empty', () => {
      const item = { purchaseInfoId: 1, price: 100, shopeePrice: null, coinReward: null, quantity: 1, meetupOnly: false, alsoOnShopee: false }
      expect(toBatchListingForm(item, { description: undefined, status: ListingStatus.上架中 }).description).toBeNull()
    })
  })
})

describe('已上架購買紀錄的修改', () => {
  it('有訂單保留時，件數不能低於保留數量，也不能改成不可上架的狀態', () => {
    expect(getReservationConflict(0, { status: ModelStatus.已賣出, amount: 0 })).toBeNull()
    expect(getReservationConflict(2, { status: ModelStatus.未組裝, amount: 2 })).toBeNull()
    expect(getReservationConflict(2, { status: ModelStatus.未組裝, amount: 1 })).toContain('保留')
    expect(getReservationConflict(1, { status: ModelStatus.已賣出, amount: 3 })).toContain('保留')
  })
  it('件數減少時商品數量跟著調降，但不低於保留數量', () => {
    expect(getSyncedListingQuantity({ quantity: 3, reserved: 0 }, 5)).toBeNull()
    expect(getSyncedListingQuantity({ quantity: 3, reserved: 0 }, 2)).toBe(2)
    expect(getSyncedListingQuantity({ quantity: 3, reserved: 2 }, 2)).toBe(2)
  })
})
