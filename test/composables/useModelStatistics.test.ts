import { describe, it, expect } from 'vitest'
import useModelStatistics from '@/composables/useModelStatistics'
import useProfit from '@/composables/useProfit'
import { filterModelsByStatus } from '@/utils/modelStatus'
import { Currency, ModelStatus, type Model } from '~/types/model'
import { myModels, mixed, soldAtLoss, soldWithoutPrice } from '../fixtures/myModels'

const soldModels = filterModelsByStatus(myModels, ModelStatus.已賣出)

describe('useModelStatistics（以 fixtures/myModels 情境驗證統計區）', () => {
  it('總花費只算尚未賣出的購買紀錄', () => {
    const { getTotalCost } = useModelStatistics()
    // 虎式 500 + 豹式 900 + 零戰已組裝 800 + 零戰未組裝 800 + 大和號 1200 + 四號 300 × 2
    expect(getTotalCost(myModels)).toBe(4800)
  })

  it('總花費含追加金額（每件計，乘上數量）', () => {
    const { getTotalCost } = useModelStatistics()
    const carrier = { purchase_infos: [{ id: 1, status: ModelStatus.已組裝, currency: Currency.TW, price: 1000, amount: 2, sellingPrice: 0, sellingCurrency: Currency.TW,
      extraCosts: [{ name: '蝕刻片', price: 250, currency: Currency.TW }, { name: '木甲板', price: 150, currency: Currency.TW }] }] } as unknown as Model
    expect(getTotalCost([carrier])).toBe(2800)
  })

  it('本月花費：購買單價依購買日期、追加金額依各自日期（沒填跟購買日期）歸月，乘上數量', () => {
    const { getMonthlyPurchaseCost } = useModelStatistics()
    const carrier = { purchase_infos: [{ id: 1, status: ModelStatus.已組裝, currency: Currency.TW, price: 1000, amount: 2, purchase_date: '2026-11-05T00:00:00.000Z',
      extraCosts: [
        { name: '蝕刻片', price: 250, currency: Currency.TW },
        { name: '木甲板', price: 150, currency: Currency.TW, date: '2026-12-10T00:00:00.000Z' },
      ] }] } as unknown as Model
    expect(getMonthlyPurchaseCost([carrier], '2026-11-20T00:00:00.000Z')).toBe(2500)
    expect(getMonthlyPurchaseCost([carrier], '2026-12-20T00:00:00.000Z')).toBe(300)
    expect(getMonthlyPurchaseCost([carrier], '2026-10-20T00:00:00.000Z')).toBe(0)
  })

  it('本月花費：沒有購買日期的紀錄不計，但有日期的追加金額照算', () => {
    const { getMonthlyPurchaseCost } = useModelStatistics()
    const model = { purchase_infos: [{ id: 1, status: ModelStatus.已組裝, currency: Currency.TW, price: 1000, amount: 1, purchase_date: null,
      extraCosts: [{ name: '補土', price: 80, currency: Currency.TW, date: '2026-12-01T00:00:00.000Z' }, { name: '水貼', price: 50, currency: Currency.TW }] }] } as unknown as Model
    expect(getMonthlyPurchaseCost([model], '2026-12-15T00:00:00.000Z')).toBe(80)
  })

  it('已賣出金額只算已賣出紀錄的售價乘數量', () => {
    const { getSoldAmount } = useModelStatistics()
    // 零戰 1000 + 鋼彈 800 × 2 + 雪曼 0
    expect(getSoldAmount(soldModels)).toBe(2600)
  })

  it('已賣出的手續費合計：只算已賣出的紀錄，手續費是整筆總額不乘數量', () => {
    const { getTotalSellingFees } = useModelStatistics()
    const info = (status: ModelStatus, fees: number[]) => ({ id: 1, status, currency: Currency.TW, price: 100, amount: 2, sellingPrice: 200, sellingCurrency: Currency.TW,
      sellingFees: fees.map(price => ({ name: '手續費', price })) })
    const models = [
      { purchase_infos: [info(ModelStatus.已賣出, [30, 10.4]), info(ModelStatus.已組裝, [99])] },
      { purchase_infos: [info(ModelStatus.已賣出, [20])] },
    ] as unknown as Model[]
    expect(getTotalSellingFees(models)).toBe(60)
    expect(getTotalSellingFees(soldModels)).toBe(0)
  })

  it('已賣出毛利總和，算不出毛利的模型以 0 計', () => {
    const { getTotalSoldProfit } = useModelStatistics()
    // 零戰 +200、鋼彈 −160、雪曼算不出
    expect(getTotalSoldProfit(soldModels)).toBe(40)
  })

  it('已賣出卡片的單一模型毛利與顏色', () => {
    const { getModelSoldProfit, profitText, profitClass } = useProfit()
    expect(getModelSoldProfit(mixed)).toBe(200)
    expect(profitText(200)).toBe('+200')
    expect(profitClass(200)).toBe('text-acent-300')

    expect(getModelSoldProfit(soldAtLoss)).toBe(-160)
    expect(profitText(-160)).toBe('-160')
    expect(profitClass(-160)).toBe('text-olive-300')

    // 顯示「毛利 -」
    expect(getModelSoldProfit(soldWithoutPrice)).toBeNull()
  })
})
