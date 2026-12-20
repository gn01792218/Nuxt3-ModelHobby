import { describe, it, expect } from 'vitest'
import { ModelBrand, type Model } from '~/types/model'
import { DEFAULT_BUY_MESSAGE, INQUIRY_MESSAGE, buildListingBuyMessage, buildModelInquiryMessage } from '@/utils/contactMessage'
import { buildListing } from '../fixtures/shopListings'

const URL = 'https://example.com/shop/1'

describe('contactMessage', () => {
  describe('buildListingBuyMessage', () => {
    it('should use the seller opening and append listing info, quantity and meetup pickup', () => {
      const listing = buildListing({
        id: 12,
        title: '虎式戰車 完成品',
        price: 12000,
        model: { id: 1, name_zh: '虎式戰車', brand: ModelBrand.MENG } as Model,
      })
      expect(buildListingBuyMessage(listing, URL, '  哈囉，想買這個\n謝謝  ')).toBe([
        '哈囉，想買這個\n謝謝',
        '商品名稱：虎式戰車 完成品',
        '售價：NT$ 12,000',
        `品牌：${ModelBrand.MENG}`,
        '商品貨號：MH-12',
        `商品頁：${URL}`,
        '數量：',
        '取貨方式：面交',
      ].join('\n'))
    })

    it('should fill quantity 1 only when exactly one is available', () => {
      expect(buildListingBuyMessage(buildListing({ quantity: 1 }), URL)).toContain('\n數量：1\n')
      expect(buildListingBuyMessage(buildListing({ quantity: 3, reserved: 2 }), URL)).toContain('\n數量：1\n')
      expect(buildListingBuyMessage(buildListing({ quantity: 2 }), URL)).toContain('\n數量：\n')
    })

    it('should fall back to default opening and skip empty brand', () => {
      const listing = buildListing({ id: 3 })
      const message = buildListingBuyMessage(listing, URL, '   ')
      expect(message.startsWith(`${DEFAULT_BUY_MESSAGE}\n商品名稱：虎式戰車`)).toBe(true)
      expect(message).not.toContain('品牌')
      expect(buildListingBuyMessage(listing, URL, null)).toBe(message)
    })
  })

  describe('buildModelInquiryMessage', () => {
    it('should use display name and gallery url without price or sku', () => {
      const model = { name_zh: '虎式戰車', display_name: '虎式 初期型', brand: ModelBrand.MENG } as Model
      expect(buildModelInquiryMessage(model, 'https://example.com/Gallery/5')).toBe([
        INQUIRY_MESSAGE,
        '模型名稱：虎式 初期型',
        `品牌：${ModelBrand.MENG}`,
        '展示頁：https://example.com/Gallery/5',
        '數量：',
        '取貨方式：面交',
      ].join('\n'))
    })
  })
})
