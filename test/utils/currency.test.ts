import { describe, it, expect } from 'vitest'
import { formatCurrencyPrice, formatRoundedTWD } from '@/utils/currency'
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
