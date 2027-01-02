import { describe, expect, it } from 'vitest'
import {
  COIN_AMOUNT_MAX,
  applyCoinRewardPercent,
  calculateCoinUse,
  calculateOrderCoinReward,
  formatCoinRewardPercent,
  formatCoins,
  getEffectiveCoinRewardPercent,
  getListingCoinReward,
  parseCoinAdjustInput,
  readCoinAmount,
} from '~/utils/coin'

describe('formatCoins', () => {
  it('加上千分位與單位', () => {
    expect(formatCoins(1234)).toBe(`${(1234).toLocaleString('en-US')} 模幣`)
    expect(formatCoins(0)).toBe('0 模幣')
  })
})

describe('回饋比例', () => {
  it('小數比例換成萬分之幾計算，不會因浮點誤差少算', () => {
    expect(applyCoinRewardPercent(10000, 0.57)).toBe(57)
    expect(applyCoinRewardPercent(1500, 0.1)).toBe(1)
    expect(applyCoinRewardPercent(999, 0.1)).toBe(0)
    expect(applyCoinRewardPercent(1999, 1)).toBe(19)
    expect(applyCoinRewardPercent(-100, 1)).toBe(0)
  })
  it('全站回饋關閉時實際比例是 0', () => {
    expect(getEffectiveCoinRewardPercent({ coinRewardEnabled: true, coinRewardPercent: 0.5 })).toBe(0.5)
    expect(getEffectiveCoinRewardPercent({ coinRewardEnabled: false, coinRewardPercent: 0.5 })).toBe(0)
  })
  it('顯示文字不補多餘的 0', () => {
    expect(formatCoinRewardPercent(1)).toBe('1%')
    expect(formatCoinRewardPercent(0.1)).toBe('0.1%')
    expect(formatCoinRewardPercent(0.25)).toBe('0.25%')
  })
})

describe('getListingCoinReward', () => {
  it('有固定枚數用固定枚數（0 代表不回饋），否則依比例無條件捨去', () => {
    expect(getListingCoinReward(1999, null, 1)).toBe(19)
    expect(getListingCoinReward(1999, undefined, 2)).toBe(39)
    expect(getListingCoinReward(1999, 50, 1)).toBe(50)
    expect(getListingCoinReward(1999, 0, 1)).toBe(0)
    expect(getListingCoinReward(1999, null, 0)).toBe(0)
    expect(getListingCoinReward(15000, null, 0.1)).toBe(15)
    expect(getListingCoinReward(1999, 50, 0)).toBe(50) //全站回饋關閉時固定枚數照送
  })
})

describe('calculateOrderCoinReward', () => {
  it('依比例的商品以實付金額計算，固定枚數照件數送', () => {
    const lines = [
      { amount: 2000, discountShare: 200, quantity: 2, coinReward: null },
      { amount: 500, discountShare: 0, quantity: 1, coinReward: 30 },
    ]
    expect(calculateOrderCoinReward(lines, 0, 1)).toBe(18 + 30)
  })

  it('模幣折抵依比例分攤，折掉的部分不回饋', () => {
    const lines = [
      { amount: 1000, discountShare: 0, quantity: 1, coinReward: null },
      { amount: 1000, discountShare: 0, quantity: 1, coinReward: 5 },
    ]
    // 模幣折 400，依比例的商品分攤 200 → (1000 − 200) × 1% = 8
    expect(calculateOrderCoinReward(lines, 400, 1)).toBe(8 + 5)
  })

  it('折扣超過金額、沒有實付時不回饋比例部分', () => {
    expect(calculateOrderCoinReward([{ amount: 100, discountShare: 300, quantity: 1, coinReward: null }], 0, 1)).toBe(0)
    expect(calculateOrderCoinReward([], 0, 1)).toBe(0)
  })
})

describe('calculateCoinUse', () => {
  const base = { balance: 1000, goodsPayable: 1000, maxUsePercent: 30, totalBeforeCoins: 1060, minPayable: 1 }

  it('取餘額、上限比例、至少留應付金額中最小的', () => {
    expect(calculateCoinUse(base)).toBe(300)
    expect(calculateCoinUse({ ...base, balance: 120 })).toBe(120)
    expect(calculateCoinUse({ ...base, maxUsePercent: 100, totalBeforeCoins: 1000 })).toBe(999)
  })

  it('沒有餘額、上限 0 或金額為負時是 0', () => {
    expect(calculateCoinUse({ ...base, balance: 0 })).toBe(0)
    expect(calculateCoinUse({ ...base, maxUsePercent: 0 })).toBe(0)
    expect(calculateCoinUse({ ...base, goodsPayable: -50 })).toBe(0)
    expect(calculateCoinUse({ ...base, totalBeforeCoins: 0 })).toBe(0)
  })
})

describe('readCoinAmount', () => {
  it('空值回 null，超出範圍或非整數回錯誤', () => {
    expect(readCoinAmount('', '回饋模幣').data).toBeNull()
    expect(readCoinAmount(20, '回饋模幣').data).toBe(20)
    expect(readCoinAmount(0, '兌換價', 1).error).toContain('兌換價必須是 1～')
    expect(readCoinAmount(1.5, '回饋模幣').error).toBeTruthy()
    expect(readCoinAmount(COIN_AMOUNT_MAX + 1, '回饋模幣').error).toBeTruthy()
  })
})

describe('parseCoinAdjustInput', () => {
  it('接受正負整數與原因，清掉控制字元', () => {
    expect(parseCoinAdjustInput({ delta: -30, note: ' 補償\n運費 ' }).data).toEqual({ delta: -30, note: '補償 運費' })
  })

  it('枚數為 0、超過上限、非整數，或原因空白、過長都擋下', () => {
    expect(parseCoinAdjustInput({ delta: 0, note: '測試' }).error).toBeTruthy()
    expect(parseCoinAdjustInput({ delta: COIN_AMOUNT_MAX + 1, note: '測試' }).error).toBeTruthy()
    expect(parseCoinAdjustInput({ delta: 1.5, note: '測試' }).error).toBeTruthy()
    expect(parseCoinAdjustInput({ delta: 10, note: '   ' }).error).toBe('請填寫調整原因')
    expect(parseCoinAdjustInput({ delta: 10 }).error).toBe('請填寫調整原因')
    expect(parseCoinAdjustInput({ delta: 10, note: '字'.repeat(51) }).error).toBe('調整原因最多 50 字')
    expect(parseCoinAdjustInput(null).error).toBeTruthy()
  })
})
