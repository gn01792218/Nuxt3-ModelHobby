import { describe, it, expect } from 'vitest'
import { Currency, ModelStatus } from '~/types/model'
import { SellingChannel } from '~/types/purchaseInfo'
import { ListingStatus, PriceRuleMode } from '~/types/shop'
import {
  getDefaultSalePrice,
  getSellableQuantity,
  getSellingChannelLabel,
  getSoldPurchaseInfoData,
  parseSaleInput,
  planSale,
} from '@/utils/shopSale'
import { buildListing } from '../fixtures/shopListings'

const validBody = {
  quantity: 1,
  sellingPrice: 1200,
  sellingCurrency: Currency.TW,
  sellingDate: '2026-12-06T00:00:00.000Z',
  sellingChannel: SellingChannel.本站,
}

describe('shopSale', () => {
  describe('getSellingChannelLabel', () => {
    it('顯示中文通路，「其他」有說明時帶上說明', () => {
      expect(getSellingChannelLabel(SellingChannel.蝦皮)).toBe('蝦皮')
      expect(getSellingChannelLabel(SellingChannel.其他, ' 露天 ')).toBe('其他（露天）')
      expect(getSellingChannelLabel(SellingChannel.其他, '')).toBe('其他')
    })
    it('沒記錄回傳 null', () => {
      expect(getSellingChannelLabel(null)).toBeNull()
      expect(getSellingChannelLabel(undefined)).toBeNull()
    })
  })

  describe('getSellableQuantity', () => {
    it('取商品數量與購買紀錄件數較小者，扣掉保留中的件數', () => {
      expect(getSellableQuantity(buildListing({ quantity: 2, purchaseInfo: { id: 1, status: ModelStatus.未組裝, amount: 3 } }))).toBe(2)
      expect(getSellableQuantity(buildListing({ quantity: 3, reserved: 1 }))).toBe(2)
    })
    it('已下架的商品也能賣出', () => {
      expect(getSellableQuantity(buildListing({ status: ListingStatus.已下架 }))).toBe(3)
    })
    it('已售完或購買紀錄已賣出時為 0', () => {
      expect(getSellableQuantity(buildListing({ status: ListingStatus.已售完 }))).toBe(0)
      expect(getSellableQuantity(buildListing({ purchaseInfo: { id: 1, status: ModelStatus.已賣出, amount: 3 } }))).toBe(0)
    })
  })

  describe('getDefaultSalePrice', () => {
    const rule = { mode: PriceRuleMode.加固定金額, value: 200 }
    it('蝦皮帶蝦皮售價：手填優先，否則依加價規則', () => {
      expect(getDefaultSalePrice({ price: 1000, shopeePrice: 1500 }, SellingChannel.蝦皮, rule)).toBe(1500)
      expect(getDefaultSalePrice({ price: 1000, shopeePrice: null }, SellingChannel.蝦皮, rule)).toBe(1200)
    })
    it('其他通路帶本站售價', () => {
      expect(getDefaultSalePrice({ price: 1000, shopeePrice: 1500 }, SellingChannel.本站, rule)).toBe(1000)
      expect(getDefaultSalePrice({ price: 1000, shopeePrice: 1500 }, SellingChannel.面交, rule)).toBe(1000)
      expect(getDefaultSalePrice({ price: 1000, shopeePrice: 1500 }, SellingChannel.其他, rule)).toBe(1000)
    })
  })

  describe('parseSaleInput', () => {
    it('合法時回傳轉型後的資料，通路不是其他時說明清空', () => {
      const result = parseSaleInput({ ...validBody, quantity: '2', sellingChannelNote: '不該留下' }, buildListing())
      expect(result.data).toEqual({
        quantity: 2,
        sellingPrice: 1200,
        sellingCurrency: Currency.TW,
        sellingExchangeRate: null,
        sellingDate: new Date('2026-12-06T00:00:00.000Z'),
        sellingChannel: SellingChannel.本站,
        sellingChannelNote: null,
        sellingFees: [],
        sellingNote: null,
      })
    })
    it('手續費與賣出備註一併檢查與整理', () => {
      const result = parseSaleInput({ ...validBody, sellingFees: [{ name: ' 成交手續費 ', price: '30' }], sellingNote: ' 對帳單 12 月 ' }, buildListing())
      expect(result.data?.sellingFees).toEqual([{ name: '成交手續費', price: 30 }])
      expect(result.data?.sellingNote).toBe('對帳單 12 月')
      expect(parseSaleInput({ ...validBody, sellingFees: [{ name: '', price: 30 }] }, buildListing()).error).toBe('請輸入第 1 筆手續費的名稱')
    })
    it('通路為其他時保留說明', () => {
      expect(parseSaleInput({ ...validBody, sellingChannel: SellingChannel.其他, sellingChannelNote: '露天' }, buildListing()).data?.sellingChannelNote).toBe('露天')
    })
    it('數量超過可賣件數或不是正整數時回傳錯誤', () => {
      expect(parseSaleInput({ ...validBody, quantity: 4 }, buildListing()).error).toBe('賣出數量必須是 1～3 的整數')
      expect(parseSaleInput({ ...validBody, quantity: 0 }, buildListing()).error).toBe('賣出數量必須是 1～3 的整數')
      expect(parseSaleInput({ ...validBody, quantity: 1.5 }, buildListing()).error).toBe('賣出數量必須是 1～3 的整數')
    })
    it('沒有可賣數量時回傳錯誤', () => {
      expect(parseSaleInput(validBody, buildListing({ status: ListingStatus.已售完 })).error).toBe('這個商品沒有可賣出的數量')
    })
    it('缺賣價、通路、日期或值不合法時回傳錯誤', () => {
      expect(parseSaleInput({ ...validBody, sellingPrice: null }, buildListing()).error).toBe('請輸入賣出價格')
      expect(parseSaleInput({ ...validBody, sellingChannel: undefined }, buildListing()).error).toBe('請選擇賣出通路')
      expect(parseSaleInput({ ...validBody, sellingDate: null }, buildListing()).error).toBe('請選擇賣出日期')
      expect(parseSaleInput({ ...validBody, sellingChannel: 'ruten' }, buildListing()).error).toBe('賣出通路不正確')
      expect(parseSaleInput({ ...validBody, sellingPrice: -1 }, buildListing()).error).toBe('請輸入正確的賣出價格')
      expect(parseSaleInput({ ...validBody, sellingChannel: SellingChannel.其他, sellingChannelNote: 'a'.repeat(51) }, buildListing()).error).toBe('通路說明最多 50 個字')
    })
  })

  describe('planSale', () => {
    it('部分賣出：拆分購買紀錄、扣商品數量、維持原狀態', () => {
      expect(planSale(buildListing({ quantity: 2, purchaseInfo: { id: 1, status: ModelStatus.完成品, amount: 2 } }), 1))
        .toEqual({ splitPurchaseInfo: true, listingQuantity: 1, listingStatus: ListingStatus.上架中 })
    })
    it('全部賣出：不拆分，商品改成已售完且數量不動', () => {
      expect(planSale(buildListing({ quantity: 2, purchaseInfo: { id: 1, status: ModelStatus.完成品, amount: 2 } }), 2))
        .toEqual({ splitPurchaseInfo: false, listingQuantity: 2, listingStatus: ListingStatus.已售完 })
    })
    it('商品數量比購買紀錄少時賣完商品：仍要拆分（原紀錄還有未賣的件數），商品改成已售完', () => {
      expect(planSale(buildListing({ quantity: 1, purchaseInfo: { id: 1, status: ModelStatus.未組裝, amount: 3 } }), 1))
        .toEqual({ splitPurchaseInfo: true, listingQuantity: 1, listingStatus: ListingStatus.已售完 })
    })
    it('剩下的件數都被其他訂單保留時不算賣完，扣掉數量維持上架中', () => {
      expect(planSale(buildListing({ quantity: 3, reserved: 1 }), 2))
        .toEqual({ splitPurchaseInfo: true, listingQuantity: 1, listingStatus: ListingStatus.上架中 })
    })
    it('已下架的商品部分賣出時維持已下架', () => {
      expect(planSale(buildListing({ status: ListingStatus.已下架 }), 1).listingStatus).toBe(ListingStatus.已下架)
    })
  })

  describe('getSoldPurchaseInfoData', () => {
    it('手續費是子表，不放進購買紀錄的欄位', () => {
      const result = parseSaleInput({ ...validBody, sellingFees: [{ name: '成交手續費', price: 30 }] }, buildListing())
      expect(getSoldPurchaseInfoData(result.data!)).not.toHaveProperty('sellingFees')
    })
    it('寫入賣出欄位並把狀態改成已賣出，不帶數量', () => {
      const result = parseSaleInput(validBody, buildListing())
      expect(getSoldPurchaseInfoData(result.data!)).toEqual({
        sellingPrice: 1200,
        sellingCurrency: Currency.TW,
        sellingExchangeRate: null,
        sellingDate: new Date('2026-12-06T00:00:00.000Z'),
        sellingChannel: SellingChannel.本站,
        sellingChannelNote: null,
        sellingNote: null,
        status: ModelStatus.已賣出,
      })
    })
  })
})
