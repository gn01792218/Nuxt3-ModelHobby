import { describe, it, expect } from 'vitest'
import { getSellingAmounts } from '@/utils/sellingAmount'

describe('getSellingAmounts', () => {
  it('賣出總額為單價乘件數，手續費整筆合計，實收為兩者相減', () => {
    const source = { sellingPrice: 350, sellingFees: [{ name: '成交手續費', price: 28 }, { name: '金流服務費', price: 7 }] }
    expect(getSellingAmounts(source, 3)).toEqual({ gross: 1050, fee: 35, net: 1015 })
  })
  it('沒有手續費時實收等於賣出總額', () => {
    expect(getSellingAmounts({ sellingPrice: 350, sellingFees: [] }, 1)).toEqual({ gross: 350, fee: 0, net: 350 })
    expect(getSellingAmounts({ sellingPrice: 350 }, 2)).toEqual({ gross: 700, fee: 0, net: 700 })
  })
  it('空白金額當 0，小數取到兩位', () => {
    const source = { sellingPrice: 0.1, sellingFees: [{ name: '手續費', price: null }, { name: '金流', price: 0.2 }] }
    expect(getSellingAmounts(source, 3)).toEqual({ gross: 0.3, fee: 0.2, net: 0.1 })
  })
  it('沒填賣出價時金額為 0', () => {
    expect(getSellingAmounts({ sellingPrice: 0, sellingFees: [] }, 1)).toEqual({ gross: 0, fee: 0, net: 0 })
  })
})
