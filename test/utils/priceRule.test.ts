import { describe, it, expect } from 'vitest'
import { applyPriceRule } from '@/utils/priceRule'
import { PriceRuleMode } from '~/types/shop'

describe('applyPriceRule', () => {
  it('should multiply the base price and round to integer', () => {
    expect(applyPriceRule(1000, { mode: PriceRuleMode.倍率, value: 1.25 })).toBe(1250)
    expect(applyPriceRule(333.3, { mode: PriceRuleMode.倍率, value: 1.5 })).toBe(500)
  })

  it('should add a fixed amount and round to integer', () => {
    expect(applyPriceRule(1234.4, { mode: PriceRuleMode.加固定金額, value: 300 })).toBe(1534)
    expect(applyPriceRule(1000, { mode: PriceRuleMode.加固定金額, value: -200 })).toBe(800)
  })

  it('should return null when there is no base price', () => {
    expect(applyPriceRule(null, { mode: PriceRuleMode.倍率, value: 1.2 })).toBeNull()
    expect(applyPriceRule(undefined, { mode: PriceRuleMode.加固定金額, value: 100 })).toBeNull()
    expect(applyPriceRule(0, { mode: PriceRuleMode.加固定金額, value: 100 })).toBeNull()
  })

  it('should return null for invalid rule values or non-positive results', () => {
    expect(applyPriceRule(1000, { mode: PriceRuleMode.倍率, value: 0 })).toBeNull()
    expect(applyPriceRule(1000, { mode: PriceRuleMode.倍率, value: Number.NaN })).toBeNull()
    expect(applyPriceRule(1000, { mode: PriceRuleMode.加固定金額, value: -1000 })).toBeNull()
  })
})
