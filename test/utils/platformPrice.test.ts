import { describe, it, expect } from 'vitest'
import {
  PLATFORM_PRICE_MAX,
  describePriceRule,
  getPlatformComparePrices,
  getPlatformPrice,
  getPlatformSaving,
  isPlatformPriceFromRule,
  normalizePlatformPriceRule,
  parsePlatformPriceInput,
  validatePlatformPriceInput,
  validatePlatformPriceRule,
} from '@/utils/platformPrice'
import { PriceRuleMode, SalesPlatform } from '~/types/shop'
import { buildListing } from '../fixtures/shopListings'

const multiply = { mode: PriceRuleMode.倍率, value: 1.08 }
const add = { mode: PriceRuleMode.加固定金額, value: 150 }

describe('getPlatformPrice / isPlatformPriceFromRule', () => {
  it('手填的售價優先', () => {
    const listing = buildListing({ price: 1000, shopeePrice: 1300 })
    expect(getPlatformPrice(listing, SalesPlatform.蝦皮, multiply)).toBe(1300)
    expect(isPlatformPriceFromRule(listing, SalesPlatform.蝦皮, multiply)).toBe(false)
  })
  it('沒手填時依規則從本站售價計算並四捨五入', () => {
    const listing = buildListing({ price: 1234, shopeePrice: null })
    expect(getPlatformPrice(listing, SalesPlatform.蝦皮, multiply)).toBe(1333)
    expect(getPlatformPrice(listing, SalesPlatform.蝦皮, add)).toBe(1384)
    expect(isPlatformPriceFromRule(listing, SalesPlatform.蝦皮, add)).toBe(true)
  })
  it('沒手填也沒規則時與本站售價相同', () => {
    const listing = buildListing({ price: 1000, shopeePrice: null })
    expect(getPlatformPrice(listing, SalesPlatform.蝦皮, null)).toBe(1000)
    expect(isPlatformPriceFromRule(listing, SalesPlatform.蝦皮, null)).toBe(false)
  })
})

describe('getPlatformComparePrices', () => {
  const rules = { [SalesPlatform.蝦皮]: add }
  it('有同時掛該平台且售價高於本站才列出', () => {
    expect(getPlatformComparePrices(buildListing({ price: 1000, alsoOnShopee: true }), rules)).toEqual([{ platform: SalesPlatform.蝦皮, price: 1150 }])
    expect(getPlatformComparePrices(buildListing({ price: 1000, alsoOnShopee: false }), rules)).toEqual([])
  })
  it('外部售價不高於本站時不列出', () => {
    expect(getPlatformComparePrices(buildListing({ price: 1000, alsoOnShopee: true }), {})).toEqual([])
    expect(getPlatformComparePrices(buildListing({ price: 1000, alsoOnShopee: true, shopeePrice: 900 }), rules)).toEqual([])
  })
})

describe('getPlatformSaving', () => {
  it('以售價最高的平台計算省下金額，百分比無條件捨去', () => {
    expect(getPlatformSaving(1000, [{ platform: SalesPlatform.蝦皮, price: 1099 }])).toEqual({ platform: SalesPlatform.蝦皮, price: 1099, label: '蝦皮', amount: 99, percent: 9 })
  })
  it('沒有比價或沒比較便宜時回傳 null', () => {
    expect(getPlatformSaving(1000, [])).toBeNull()
    expect(getPlatformSaving(1000, undefined)).toBeNull()
    expect(getPlatformSaving(1000, [{ platform: SalesPlatform.蝦皮, price: 1000 }])).toBeNull()
  })
})

describe('normalizePlatformPriceRule / validatePlatformPriceRule', () => {
  it('mode 不合法或數值不是數字時視為不加價', () => {
    expect(normalizePlatformPriceRule('', 0)).toBeNull()
    expect(normalizePlatformPriceRule('divide', 2)).toBeNull()
    expect(normalizePlatformPriceRule(PriceRuleMode.倍率, '')).toBeNull()
    expect(normalizePlatformPriceRule(PriceRuleMode.倍率, 'abc')).toBeNull()
    expect(normalizePlatformPriceRule(PriceRuleMode.倍率, '1.1')).toEqual({ mode: PriceRuleMode.倍率, value: 1.1 })
  })
  it('倍率 1～10、固定金額為正整數且不超過上限', () => {
    expect(validatePlatformPriceRule(null)).toBeNull()
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.倍率, value: 1.1 })).toBeNull()
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.倍率, value: 0.9 })).toContain('倍率')
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.倍率, value: 11 })).toContain('倍率')
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.加固定金額, value: 100 })).toBeNull()
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.加固定金額, value: 0 })).toContain('固定金額')
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.加固定金額, value: 10.5 })).toContain('固定金額')
    expect(validatePlatformPriceRule({ mode: PriceRuleMode.加固定金額, value: PLATFORM_PRICE_MAX + 1 })).toContain('固定金額')
  })
})

describe('parsePlatformPriceInput / validatePlatformPriceInput', () => {
  it('空白代表依規則（null），其餘轉成數字', () => {
    expect(parsePlatformPriceInput('')).toBeNull()
    expect(parsePlatformPriceInput('  ')).toBeNull()
    expect(parsePlatformPriceInput(undefined)).toBeNull()
    expect(parsePlatformPriceInput('1200')).toBe(1200)
    expect(Number.isNaN(parsePlatformPriceInput('abc'))).toBe(true)
  })
  it('有填時需為範圍內的正整數', () => {
    expect(validatePlatformPriceInput(null, SalesPlatform.蝦皮)).toBeNull()
    expect(validatePlatformPriceInput(1200, SalesPlatform.蝦皮)).toBeNull()
    expect(validatePlatformPriceInput(Number.NaN, SalesPlatform.蝦皮)).toContain('蝦皮售價')
    expect(validatePlatformPriceInput(PLATFORM_PRICE_MAX + 1, SalesPlatform.蝦皮)).toContain('蝦皮售價')
  })
})

describe('describePriceRule', () => {
  it('說明規則內容', () => {
    expect(describePriceRule(null)).toBe('不加價（與本站售價相同）')
    expect(describePriceRule(multiply)).toBe('本站售價 × 1.08')
    expect(describePriceRule({ mode: PriceRuleMode.加固定金額, value: 1500 })).toBe('本站售價 + 1,500 元')
  })
})
