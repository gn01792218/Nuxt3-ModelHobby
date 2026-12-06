import { describe, it, expect } from 'vitest'
import {
  applyFinishInfoLink,
  getFinishInfoLabel,
  getLinkableFinishInfos,
  getLinkablePurchaseInfos,
  getLinkedFinishInfo,
  shouldSuggestFinishInfoLink,
} from '@/utils/finishInfo'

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

  describe('getLinkableFinishInfos', () => {
    const finishInfos = [
      { id: 1, title: '沙漠迷彩', purchaseInfoId: null },
      { id: 2, title: '', purchaseInfoId: 10 },
      { id: 3, title: '', purchaseInfoId: 11 },
    ]

    it('列出未對應與已對應這筆的完成資訊，名稱依模型中的順序', () => {
      expect(getLinkableFinishInfos(finishInfos, 10)).toEqual([{ id: 1, label: '沙漠迷彩' }, { id: 2, label: '塗裝2' }])
    })
    it('排除已對應其他購買紀錄的', () => {
      expect(getLinkableFinishInfos(finishInfos, 99).map(info => info.id)).toEqual([1])
    })
  })

  describe('applyFinishInfoLink', () => {
    const build = () => [{ id: 1, purchaseInfoId: null as number | null }, { id: 2, purchaseInfoId: 10 as number | null }, { id: 3, purchaseInfoId: 11 as number | null }]

    it('改對應時清掉原本對應這筆購買紀錄的，選的指向它', () => {
      const finishInfos = build()
      applyFinishInfoLink(finishInfos, 10, 1)
      expect(finishInfos.map(info => info.purchaseInfoId)).toEqual([10, null, 11])
    })
    it('取消對應時只清掉這筆購買紀錄的對應', () => {
      const finishInfos = build()
      applyFinishInfoLink(finishInfos, 10, null)
      expect(finishInfos.map(info => info.purchaseInfoId)).toEqual([null, null, 11])
    })
  })

  describe('shouldSuggestFinishInfoLink', () => {
    it('沒有實拍照、沒對應、且有未對應的完成資訊時提醒', () => {
      expect(shouldSuggestFinishInfoLink(false, 10, [{ id: 1, purchaseInfoId: null }])).toBe(true)
    })
    it('有實拍照、已對應、或沒有可選的完成資訊時不提醒', () => {
      expect(shouldSuggestFinishInfoLink(true, 10, [{ id: 1, purchaseInfoId: null }])).toBe(false)
      expect(shouldSuggestFinishInfoLink(false, 10, [{ id: 1, purchaseInfoId: 10 }, { id: 2, purchaseInfoId: null }])).toBe(false)
      expect(shouldSuggestFinishInfoLink(false, 10, [{ id: 1, purchaseInfoId: 11 }])).toBe(false)
      expect(shouldSuggestFinishInfoLink(false, 10, [])).toBe(false)
    })
  })
})
