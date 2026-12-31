import { describe, it, expect } from 'vitest'
import { countShopTabs, getListingCategory, isInShopTab } from '@/utils/shopCategory'
import { ModelStatus, ModelType, type Model } from '~/types/model'
import { buildListing } from '../fixtures/shopListings'

function listingOf(type: ModelType | undefined, status: ModelStatus) {
  return buildListing({
    model: { id: 1, name_zh: '測試', type } as Model,
    purchaseInfo: { id: 1, status, amount: 1 },
  })
}

describe('getListingCategory', () => {
  it('未組裝的一般模型是組裝模型', () => {
    expect(getListingCategory(listingOf(ModelType.戰車與車輛, ModelStatus.未組裝))).toBe('kit')
    expect(getListingCategory(listingOf(undefined, ModelStatus.未組裝))).toBe('kit')
  })
  it('已組裝或完成品狀態是完成品', () => {
    expect(getListingCategory(listingOf(ModelType.飛機, ModelStatus.已組裝))).toBe('finished')
    expect(getListingCategory(listingOf(ModelType.飛機, ModelStatus.完成品))).toBe('finished')
  })
  it('成品模型、公仔手辦類型即使未組裝也是完成品', () => {
    expect(getListingCategory(listingOf(ModelType.成品模型, ModelStatus.未組裝))).toBe('finished')
    expect(getListingCategory(listingOf(ModelType.公仔手辦, ModelStatus.未組裝))).toBe('finished')
  })
  it('場景與配件、工具、顏料不論狀態都歸場景與配件', () => {
    expect(getListingCategory(listingOf(ModelType.場景, ModelStatus.完成品))).toBe('accessory')
    expect(getListingCategory(listingOf(ModelType.工具, ModelStatus.未組裝))).toBe('accessory')
    expect(getListingCategory(listingOf(ModelType.顏料, ModelStatus.已組裝))).toBe('accessory')
  })
})

describe('isInShopTab / countShopTabs', () => {
  const listings = [
    listingOf(ModelType.戰車與車輛, ModelStatus.未組裝),
    listingOf(ModelType.公仔手辦, ModelStatus.未組裝),
    listingOf(ModelType.船艦, ModelStatus.完成品),
    listingOf(ModelType.工具, ModelStatus.未組裝),
  ]
  it('全部分頁包含所有商品', () => {
    expect(listings.every(listing => isInShopTab(listing, 'all'))).toBe(true)
    expect(isInShopTab(listings[0], 'finished')).toBe(false)
  })
  it('各分頁數量', () => {
    expect(countShopTabs(listings)).toEqual({ all: 4, kit: 1, finished: 2, accessory: 1 })
  })
})
