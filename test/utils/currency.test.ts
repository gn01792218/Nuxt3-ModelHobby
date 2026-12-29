import { describe, it, expect } from 'vitest'
import { formatCurrencyPrice, formatRoundedAmount, formatRoundedTWD, formatShareOfTotal } from '@/utils/currency'
import { Currency } from '~/types/model'

describe('formatCurrencyPrice', () => {
  it('依幣種加上前綴與千分位', () => {
    expect(formatCurrencyPrice(1000, Currency.TW)).toBe('NT$ 1,000')
    expect(formatCurrencyPrice(250.5, Currency.RMB)).toBe('人民幣 250.5')
  })
})

describe('formatRoundedTWD', () => {
  it('四捨五入後加千分位', () => {
    expect(formatRoundedTWD(1349.5)).toBe('NT$ 1,350')
    expect(formatRoundedTWD(1125.4)).toBe('NT$ 1,125')
    expect(formatRoundedTWD(0)).toBe('NT$ 0')
  })
})

describe('formatRoundedAmount', () => {
  it('四捨五入後加千分位、不帶幣別', () => {
    expect(formatRoundedAmount(1349.5)).toBe('1,350')
    expect(formatRoundedAmount(250)).toBe('250')
  })
})

describe('formatShareOfTotal', () => {
  it('四捨五入到小數一位，尾數 0 省略', () => {
    expect(formatShareOfTotal(240, 2400)).toBe('10%')
    expect(formatShareOfTotal(132, 2400)).toBe('5.5%')
    expect(formatShareOfTotal(1, 3)).toBe('33.3%')
    expect(formatShareOfTotal(2, 3)).toBe('66.7%')
  })
  it('總額不是正數時回傳 null', () => {
    expect(formatShareOfTotal(100, 0)).toBeNull()
    expect(formatShareOfTotal(100, -5)).toBeNull()
  })
})
