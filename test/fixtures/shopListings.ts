import { ModelStatus, type Model } from '~/types/model'
import { ListingStatus, type Listing } from '~/types/shop'

// 自營購物商品假資料：預設為上架中、綁定 3 件未組裝的購買紀錄
let listingId = 0
export function buildListing(overrides: Partial<Listing> = {}): Listing {
  const id = ++listingId
  return {
    id,
    purchaseInfoId: id,
    modelId: id,
    title: null,
    price: 1000,
    shopeePrice: null,
    quantity: 3,
    reserved: 0,
    description: null,
    imgs: [],
    meetupOnly: false,
    alsoOnShopee: false,
    status: ListingStatus.上架中,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    model: { id, name_zh: '虎式戰車', display_name: undefined } as Model,
    purchaseInfo: { id, status: ModelStatus.未組裝, amount: 3 },
    ...overrides,
  }
}
