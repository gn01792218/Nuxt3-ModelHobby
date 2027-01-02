import { describe, expect, it } from 'vitest'
import { calculateCreditUse, getPokeBuyOffer, getPokeBuySuggestion } from '@/utils/storeCredit'
import { DEFAULT_SITE_SETTINGS, toSiteSettings } from '@/utils/siteSetting'

describe('getPokeBuyOffer', () => {
  const settings = { ...DEFAULT_SITE_SETTINGS, pokeGameEnabled: true, pokeBuyEnabled: true, pokeBuyPrice: 30, pokeBuyMaxPerOrder: 3 }
  it('洞洞樂開放而且打開金錢加購才有', () => {
    expect(getPokeBuyOffer(settings)).toEqual({ price: 30, maxPerOrder: 3 })
    expect(getPokeBuyOffer({ ...settings, pokeGameEnabled: false })).toBeNull()
    expect(getPokeBuyOffer({ ...settings, pokeBuyEnabled: false })).toBeNull()
  })
  it('資料庫沒填價格時用預設 30 元、每筆 3 次', () => {
    const loaded = toSiteSettings({ pokeGameEnabled: true, pokeBuyEnabled: true, pokeBuyPrice: null, pokeBuyMaxPerOrder: 0 })
    expect(getPokeBuyOffer(loaded)).toEqual({ price: 30, maxPerOrder: 3 })
  })
})

describe('calculateCreditUse', () => {
  it('不超過餘額、商品金額，付款後至少留最低金額', () => {
    expect(calculateCreditUse({ balance: 100, goodsPayable: 500, totalBeforeCredit: 560, minPayable: 1 })).toBe(100)
    expect(calculateCreditUse({ balance: 900, goodsPayable: 500, totalBeforeCredit: 560, minPayable: 1 })).toBe(500)
    expect(calculateCreditUse({ balance: 900, goodsPayable: 500, totalBeforeCredit: 500, minPayable: 1 })).toBe(499)
  })
  it('餘額是負數或 0 時不折抵', () => {
    expect(calculateCreditUse({ balance: -50, goodsPayable: 500, totalBeforeCredit: 500, minPayable: 1 })).toBe(0)
    expect(calculateCreditUse({ balance: 0, goodsPayable: 500, totalBeforeCredit: 500, minPayable: 1 })).toBe(0)
  })
})

describe('getPokeBuySuggestion', () => {
  it('還差的金額比加購價格多才提示', () => {
    expect(getPokeBuySuggestion(600, 1000, 30)).toBe(400)
    expect(getPokeBuySuggestion(980, 1000, 30)).toBeNull()
    expect(getPokeBuySuggestion(1000, 1000, 30)).toBe(1000)
  })
  it('沒設定滿額送次數時不提示', () => {
    expect(getPokeBuySuggestion(600, null, 30)).toBeNull()
  })
})
