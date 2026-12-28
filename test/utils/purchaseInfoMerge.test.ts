import { describe, it, expect } from 'vitest'
import { canMergePurchaseInfos } from '@/utils/purchaseInfoMerge'

const cost = (overrides = {}) => ({ name: '蝕刻片', price: 250, currency: 'tw', exchangeRate: null, date: null, ...overrides })

describe('canMergePurchaseInfos', () => {
  it('追加金額與備註相同（不計順序）時可以併回', () => {
    const a = { note: '盒損', extraCosts: [cost(), cost({ name: '木甲板', price: 150 })] }
    const b = { note: '盒損', extraCosts: [cost({ name: '木甲板', price: 150 }), cost()] }
    expect(canMergePurchaseInfos(a, b)).toBe(true)
    expect(canMergePurchaseInfos({ note: null, extraCosts: [] }, { note: null, extraCosts: [] })).toBe(true)
  })

  it('日期用時間值比對，Date 與字串相同時視為一樣', () => {
    const a = { note: null, extraCosts: [cost({ date: new Date('2026-12-01T00:00:00.000Z') })] }
    const b = { note: null, extraCosts: [cost({ date: '2026-12-01T00:00:00.000Z' })] }
    expect(canMergePurchaseInfos(a, b)).toBe(true)
  })

  it('追加金額筆數、內容或備註不同時不能併回', () => {
    expect(canMergePurchaseInfos({ note: null, extraCosts: [cost()] }, { note: null, extraCosts: [cost(), cost({ name: '加購' })] })).toBe(false)
    expect(canMergePurchaseInfos({ note: null, extraCosts: [cost()] }, { note: null, extraCosts: [cost({ price: 300 })] })).toBe(false)
    expect(canMergePurchaseInfos({ note: null, extraCosts: [cost()] }, { note: null, extraCosts: [cost({ exchangeRate: 4.5 })] })).toBe(false)
    expect(canMergePurchaseInfos({ note: '盒損', extraCosts: [] }, { note: null, extraCosts: [] })).toBe(false)
  })
})
