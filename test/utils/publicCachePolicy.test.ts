import { describe, expect, it } from 'vitest'
import { getPublicCacheKeysToClear, isPublicDataWrite } from '~/utils/publicCachePolicy'

describe('isPublicDataWrite', () => {
  it('影響公開資料的寫入要清快取', () => {
    expect(isPublicDataWrite('POST', '/api/myModels')).toBe(true)
    expect(isPublicDataWrite('PUT', '/api/myModels/MyModel/3')).toBe(true)
    expect(isPublicDataWrite('DELETE', '/api/shop/listings/5')).toBe(true)
    expect(isPublicDataWrite('post', '/api/favorites/7?x=1')).toBe(true)
    expect(isPublicDataWrite('PUT', '/api/model-options/2')).toBe(true)
    expect(isPublicDataWrite('PUT', '/api/model-options/order')).toBe(true)
  })
  it('讀取不清快取', () => {
    expect(isPublicDataWrite('GET', '/api/myModels')).toBe(false)
  })
  it('其他路徑或只是開頭相同的路徑不清快取', () => {
    expect(isPublicDataWrite('POST', '/api/S3/upload')).toBe(false)
    expect(isPublicDataWrite('POST', '/api/auth/login')).toBe(false)
    expect(isPublicDataWrite('POST', '/api/shopping')).toBe(false)
  })
  it('站長專用、與公開資料無關的寫入不清快取', () => {
    expect(isPublicDataWrite('PUT', '/api/shop/shopee-export-template')).toBe(false)
    expect(isPublicDataWrite('DELETE', '/api/shop/shopee-export-template')).toBe(false)
    expect(isPublicDataWrite('PUT', '/api/shop/shopee-export-setting')).toBe(true)
    expect(isPublicDataWrite('POST', '/api/shop/payment-accounts')).toBe(false)
    expect(isPublicDataWrite('POST', '/api/shop/payment-accounts/3/activate')).toBe(false)
  })
  it('結帳的優惠試算不清快取，優惠券管理會改到前台宣傳要清', () => {
    expect(isPublicDataWrite('POST', '/api/shop/coupon-quote')).toBe(false)
    expect(isPublicDataWrite('POST', '/api/shop/coupons')).toBe(true)
    expect(isPublicDataWrite('PUT', '/api/shop/coupons/3')).toBe(true)
  })
  it('訂單會改到商品保留數量，要清快取', () => {
    expect(isPublicDataWrite('POST', '/api/shop/orders')).toBe(true)
    expect(isPublicDataWrite('POST', '/api/shop/admin/orders/261226-ABCDEFGH/action')).toBe(true)
  })
})

describe('作者頻道', () => {
  it('修改頻道要清全部公開快取，上傳或清除頻道圖片不清', () => {
    expect(getPublicCacheKeysToClear('PUT', '/api/creators/1')).toBe('all')
    expect(isPublicDataWrite('POST', '/api/creators/image')).toBe(false)
    expect(isPublicDataWrite('DELETE', '/api/creators/image')).toBe(false)
  })
})

describe('getPublicCacheKeysToClear', () => {
  it('收藏只清模型清單與該模型，不清商品、優惠等其他快取', () => {
    expect(getPublicCacheKeysToClear('POST', '/api/favorites/7')).toEqual(['models', 'model:7'])
    expect(getPublicCacheKeysToClear('DELETE', '/api/favorites/7?x=1')).toEqual(['models', 'model:7'])
  })
  it('收藏的模型 id 不合法時不清', () => {
    expect(getPublicCacheKeysToClear('POST', '/api/favorites/abc')).toBeNull()
  })
  it('其他會影響公開資料的寫入全部清', () => {
    expect(getPublicCacheKeysToClear('POST', '/api/shop/orders')).toBe('all')
    expect(getPublicCacheKeysToClear('PUT', '/api/myModels/MyModel/3')).toBe('all')
  })
  it('網站設定只清自己的快取，上傳/刪除圖片不清', () => {
    expect(getPublicCacheKeysToClear('PUT', '/api/site-settings')).toEqual(['site-settings'])
    expect(getPublicCacheKeysToClear('PUT', '/api/admin/poke/settings')).toEqual(['site-settings'])
    expect(getPublicCacheKeysToClear('POST', '/api/admin/poke/boards')).toBeNull()
    expect(getPublicCacheKeysToClear('POST', '/api/me/poke/holes')).toBeNull()
    expect(getPublicCacheKeysToClear('POST', '/api/site-settings/image')).toBeNull()
    expect(getPublicCacheKeysToClear('DELETE', '/api/site-settings/image')).toBeNull()
    expect(getPublicCacheKeysToClear('GET', '/api/site-settings')).toBeNull()
  })
  it('數位套件管理只清買就送宣傳、節慶禮與商店數位套件的快取', () => {
    expect(getPublicCacheKeysToClear('POST', '/api/admin/digital-kits/mini/gifts')).toEqual(['kit-promotions', 'festival-gifts', 'shop-kits'])
    expect(getPublicCacheKeysToClear('PUT', '/api/admin/digital-kits/mini/settings')).toEqual(['kit-promotions', 'festival-gifts', 'shop-kits'])
    expect(getPublicCacheKeysToClear('DELETE', '/api/admin/digital-kits/gifts/3')).toEqual(['kit-promotions', 'festival-gifts', 'shop-kits'])
    expect(getPublicCacheKeysToClear('PUT', '/api/admin/digital-kits/mini/sale')).toEqual(['kit-promotions', 'festival-gifts', 'shop-kits'])
    // 數位套件下單在 /api/shop 底下，會改到套件保留份數，全部清
    expect(getPublicCacheKeysToClear('POST', '/api/shop/kit-orders')).toBe('all')
    expect(getPublicCacheKeysToClear('POST', '/api/shop/kits/mini/coin-redeem')).toEqual(['kit-promotions', 'festival-gifts', 'shop-kits'])
    expect(getPublicCacheKeysToClear('POST', '/api/shop/kits/mini/coin-redeem/extra')).toBe('all')
    expect(getPublicCacheKeysToClear('GET', '/api/admin/digital-kits')).toBeNull()
  })
  it('節慶禮管理只清節慶禮橫幅的快取，會員領取不清', () => {
    expect(getPublicCacheKeysToClear('POST', '/api/admin/festival-gifts')).toEqual(['festival-gifts'])
    expect(getPublicCacheKeysToClear('PUT', '/api/admin/festival-gifts/3')).toEqual(['festival-gifts'])
    expect(getPublicCacheKeysToClear('DELETE', '/api/admin/festival-gifts/3')).toEqual(['festival-gifts'])
    expect(getPublicCacheKeysToClear('POST', '/api/me/festival-gifts/cny-2027/claim')).toBeNull()
  })
  it('讀取與無關的寫入不清', () => {
    expect(getPublicCacheKeysToClear('GET', '/api/favorites/7')).toBeNull()
    expect(getPublicCacheKeysToClear('POST', '/api/shop/coupon-quote')).toBeNull()
  })
})
