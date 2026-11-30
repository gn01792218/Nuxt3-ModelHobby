import { describe, it, expect } from 'vitest'
import { getFinishInfoLabel, getLinkablePurchaseInfos, getLinkedFinishInfo } from '@/utils/finishInfo'

describe('finishInfo', () => {
  describe('getFinishInfoLabel', () => {
    it('should use title or fall back to 塗裝 N', () => {
      expect(getFinishInfoLabel({ title: '沙漠迷彩' }, 0)).toBe('沙漠迷彩')
      expect(getFinishInfoLabel({ title: '  ' }, 1)).toBe('塗裝2')
    })
  })

  describe('getLinkedFinishInfo', () => {
    const finishInfos = [{ id: 1, purchaseInfoId: null }, { id: 2, purchaseInfoId: 10 }]

    it('should find the finish info linked to the purchase info with its index', () => {
      expect(getLinkedFinishInfo(finishInfos, 10)).toEqual({ finishInfo: finishInfos[1], index: 1 })
    })

    it('should return null when not linked', () => {
      expect(getLinkedFinishInfo(finishInfos, 11)).toBeNull()
    })
  })

  describe('getLinkablePurchaseInfos', () => {
    const purchaseInfos = [{ id: 10 }, { id: 11 }, { id: 12 }]
    const finishInfos = [{ id: 1, purchaseInfoId: 10 }, { id: 2, purchaseInfoId: 11 }, { id: 3, purchaseInfoId: null }]

    it('should exclude purchase infos linked by other finish infos', () => {
      expect(getLinkablePurchaseInfos(purchaseInfos, finishInfos, 3).map(p => p.id)).toEqual([12])
    })

    it('should keep the one linked by the current finish info', () => {
      expect(getLinkablePurchaseInfos(purchaseInfos, finishInfos, 1).map(p => p.id)).toEqual([10, 12])
    })

    it('should exclude all linked ones when creating (no current id)', () => {
      expect(getLinkablePurchaseInfos(purchaseInfos, finishInfos).map(p => p.id)).toEqual([12])
    })
  })
})
