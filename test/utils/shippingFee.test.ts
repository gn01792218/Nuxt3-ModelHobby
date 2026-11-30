import { describe, it, expect } from 'vitest'
import { getShippingFee, getShippingFeeRows } from '@/utils/shippingFee'
import { ShippingMethod } from '~/data/shop'

describe('shippingFee', () => {
  describe('getShippingFee', () => {
    it('should be free for 面交', () => {
      expect(getShippingFee(ShippingMethod.面交, 10000)).toBe(0)
    })

    it('should follow 7-11 tiers including boundaries', () => {
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 0)).toBe(60)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 1000)).toBe(60)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 1001)).toBe(70)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 3000)).toBe(80)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 4000)).toBe(90)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 4001)).toBe(100)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 99999)).toBe(100)
    })

    it('should follow 全家 tiers', () => {
      expect(getShippingFee(ShippingMethod.全家, 1000)).toBe(60)
      expect(getShippingFee(ShippingMethod.全家, 2500)).toBe(70)
      expect(getShippingFee(ShippingMethod.全家, 3001)).toBe(80)
      expect(getShippingFee(ShippingMethod.全家, 8000)).toBe(80)
    })
  })

  describe('getShippingFeeRows', () => {
    it('should merge both stores into labeled rows', () => {
      const rows = getShippingFeeRows()
      expect(rows).toHaveLength(5)
      expect(rows[0]).toEqual({ label: '1,000 元以下', sevenEleven: 60, family: 60 })
      expect(rows[1]).toEqual({ label: '1,001 ~ 2,000 元', sevenEleven: 70, family: 70 })
      expect(rows[4]).toEqual({ label: '4,001 元以上', sevenEleven: 100, family: 80 })
    })
  })
})
