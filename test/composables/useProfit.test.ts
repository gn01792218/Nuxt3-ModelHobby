import { describe, it, expect } from 'vitest'
import useProfit from '@/composables/useProfit'
import { Currency, ModelStatus, type Model } from '~/types/model'
import type { PurchaseInfo } from '~/types/purchaseInfo'

function createPurchaseInfo(overrides: Partial<PurchaseInfo> = {}): PurchaseInfo {
  return {
    id: 1,
    status: ModelStatus.已賣出,
    currency: Currency.TW,
    price: 100,
    sellingCurrency: Currency.TW,
    sellingPrice: 150,
    amount: 1,
    ...overrides,
  } as PurchaseInfo
}

function createModel(purchase_infos?: PurchaseInfo[]): Model {
  return { purchase_infos } as Model
}

describe('useProfit', () => {
  describe('getProfit', () => {
    it('should return null when price or sellingPrice is missing', () => {
      const { getProfit } = useProfit()
      expect(getProfit(createPurchaseInfo({ sellingPrice: 0 }))).toBeNull()
      expect(getProfit(createPurchaseInfo({ price: 0 }))).toBeNull()
    })

    it('should ignore amount by default and multiply it when withAmount is true', () => {
      const { getProfit } = useProfit()
      const info = createPurchaseInfo({ amount: 2 })
      expect(getProfit(info)).toBe(50)
      expect(getProfit(info, true)).toBe(100)
    })
  })

  describe('getUnitCostTWD', () => {
    it('單件成本 = 購買單價 + 追加金額（各自換算台幣）', () => {
      const { getUnitCostTWD, getExtraCostTWD } = useProfit()
      const extraCosts = [
        { name: '蝕刻片', price: 250, currency: Currency.TW },
        { name: '木甲板', price: 20, currency: Currency.RMB, exchangeRate: 5 },
      ]
      expect(getExtraCostTWD(extraCosts)).toBe(350)
      expect(getUnitCostTWD(createPurchaseInfo({ price: 1000, extraCosts }))).toBe(1350)
      expect(getUnitCostTWD(createPurchaseInfo({ price: 1000 }))).toBe(1000)
    })

    it('getUnitCostParts 依序回傳購買單價與各筆追加金額（台幣）', () => {
      const { getUnitCostParts } = useProfit()
      const info = createPurchaseInfo({ price: 100, currency: Currency.RMB, exchangeRate: 4, extraCosts: [{ name: '蝕刻片', price: 250, currency: Currency.TW }] })
      expect(getUnitCostParts(info)).toEqual([400, 250])
      expect(getUnitCostParts(createPurchaseInfo({ price: 100 }))).toEqual([100])
    })

    it('getUnitCostItems 帶名稱：購買單價在前，追加金額依序在後', () => {
      const { getUnitCostItems } = useProfit()
      const info = createPurchaseInfo({ price: 1000, extraCosts: [{ name: '蝕刻片', price: 250, currency: Currency.TW }, { name: '木甲板', price: 150, currency: Currency.TW }] })
      expect(getUnitCostItems(info)).toEqual([{ name: '購買單價', amount: 1000 }, { name: '蝕刻片', amount: 250 }, { name: '木甲板', amount: 150 }])
    })

    it('金額沒填的追加金額以 0 計', () => {
      const { getUnitCostTWD } = useProfit()
      expect(getUnitCostTWD(createPurchaseInfo({ price: 100, extraCosts: [{ name: '未填', price: null, currency: Currency.TW }] }))).toBe(100)
    })
  })

  describe('getProfit 含追加金額', () => {
    it('毛利扣掉追加金額，乘數量時追加金額也乘數量', () => {
      const { getProfit } = useProfit()
      const info = createPurchaseInfo({ price: 100, sellingPrice: 200, amount: 2, extraCosts: [{ name: '蝕刻片', price: 30, currency: Currency.TW }] })
      expect(getProfit(info)).toBe(70)
      expect(getProfit(info, true)).toBe(140)
    })

    it('購買單價為 0 但有追加金額時仍算得出毛利', () => {
      const { getProfit } = useProfit()
      expect(getProfit(createPurchaseInfo({ price: 0, extraCosts: [{ name: '配件', price: 40, currency: Currency.TW }] }))).toBe(110)
    })
  })

  describe('getProfit 含賣出手續費', () => {
    it('手續費是整筆總額：單件毛利依數量平均分攤，乘數量時扣全額', () => {
      const { getProfit, getSellingFeeTWD } = useProfit()
      const info = createPurchaseInfo({ amount: 2, sellingFees: [{ name: '成交手續費', price: 30 }, { name: '金流服務費', price: 10 }] })
      expect(getSellingFeeTWD(info)).toBe(40)
      expect(getProfit(info)).toBe(30)
      expect(getProfit(info, true)).toBe(60)
    })
    it('手續費跟賣出價用同一個幣種與匯率換算，金額沒填的列以 0 計', () => {
      const { getSellingFeeTWD } = useProfit()
      const rmb = { sellingCurrency: Currency.RMB, sellingExchangeRate: 4, sellingFees: [{ name: '手續費', price: 10 }, { name: '未填', price: null }] }
      expect(getSellingFeeTWD(rmb)).toBe(40)
      expect(getSellingFeeTWD({ sellingCurrency: Currency.TW })).toBe(0)
    })
  })

  describe('getModelSoldProfit', () => {
    it('should sum profits of sold purchase infos multiplied by amount', () => {
      const { getModelSoldProfit } = useProfit()
      const model = createModel([
        createPurchaseInfo({ amount: 2 }), // +100
        createPurchaseInfo({ currency: Currency.RMB, price: 20, sellingPrice: 80 }), // 80 - 90 = -10
      ])
      expect(getModelSoldProfit(model)).toBe(90)
    })

    it('should ignore purchase infos that are not sold', () => {
      const { getModelSoldProfit } = useProfit()
      const model = createModel([
        createPurchaseInfo(), // +50
        createPurchaseInfo({ status: ModelStatus.已組裝, amount: 3 }),
      ])
      expect(getModelSoldProfit(model)).toBe(50)
    })

    it('should skip purchase infos whose profit cannot be calculated', () => {
      const { getModelSoldProfit } = useProfit()
      const model = createModel([
        createPurchaseInfo(),
        createPurchaseInfo({ sellingPrice: 0 }),
      ])
      expect(getModelSoldProfit(model)).toBe(50)
    })

    it('should return null when no sold purchase info has a profit', () => {
      const { getModelSoldProfit } = useProfit()
      expect(getModelSoldProfit(createModel())).toBeNull()
      expect(getModelSoldProfit(createModel([createPurchaseInfo({ sellingPrice: 0 })]))).toBeNull()
      expect(getModelSoldProfit(createModel([createPurchaseInfo({ status: ModelStatus.已組裝 })]))).toBeNull()
    })
  })

  describe('profitText / profitClass', () => {
    it('should prefix positive numbers with + and color by sign', () => {
      const { profitText, profitClass } = useProfit()
      expect(profitText(25)).toBe('+25')
      expect(profitText(-15)).toBe('-15')
      expect(profitClass(25)).toBe('text-acent-300')
      expect(profitClass(25, 'modal')).toBe('text-acent-700 dark:text-acent-300')
      expect(profitClass(-15)).toBe('text-olive-300')
      expect(profitClass(-15, 'modal')).toBe('text-olive-700 dark:text-olive-300')
      expect(profitClass(25, 'light')).toBe('text-acent-700')
      expect(profitClass(-15, 'light')).toBe('text-olive-700')
      expect(profitClass(0)).toBe('')
    })
  })
})
