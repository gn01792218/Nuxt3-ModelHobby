import { describe, it, expect } from 'vitest'
import {
  applyFinishInfoPurchaseInfoIds,
  getFinishInfoLabel,
  getFinishInfoOptions,
  getFinishInfoPurchaseInfoIds,
  getLinkedFinishInfo,
  getPurchaseInfoFinishInfoId,
  shouldSuggestFinishInfoLink,
} from '@/utils/finishInfo'

describe('finishInfo', () => {
  describe('getFinishInfoLabel', () => {
    it('should use title or fall back to 塗裝 N', () => {
      expect(getFinishInfoLabel({ title: '沙漠迷彩' }, 0)).toBe('沙漠迷彩')
      expect(getFinishInfoLabel({ title: '  ' }, 1)).toBe('塗裝2')
    })
  })

  describe('getPurchaseInfoFinishInfoId', () => {
    it('站長版購買紀錄讀 finishInfoId', () => {
      expect(getPurchaseInfoFinishInfoId({ finishInfoId: 3 })).toBe(3)
      expect(getPurchaseInfoFinishInfoId({ finishInfoId: null })).toBeNull()
    })
    it('商品的購買紀錄讀 finishInfo 物件，沒對應回傳 null', () => {
      expect(getPurchaseInfoFinishInfoId({ finishInfo: { id: 5 } })).toBe(5)
      expect(getPurchaseInfoFinishInfoId({ finishInfo: null })).toBeNull()
      expect(getPurchaseInfoFinishInfoId({})).toBeNull()
    })
  })

  describe('getLinkedFinishInfo', () => {
    const finishInfos = [{ id: 1 }, { id: 2 }]

    it('找出完成資訊與它在模型中的順序', () => {
      expect(getLinkedFinishInfo(finishInfos, 2)).toEqual({ finishInfo: finishInfos[1], index: 1 })
    })
    it('沒對應或找不到時回傳 null', () => {
      expect(getLinkedFinishInfo(finishInfos, null)).toBeNull()
      expect(getLinkedFinishInfo(finishInfos, undefined)).toBeNull()
      expect(getLinkedFinishInfo(finishInfos, 99)).toBeNull()
    })
  })

  describe('getFinishInfoOptions', () => {
    it('列出所有完成資訊（一對多不排除已被其他購買紀錄對應的），名稱依模型中的順序', () => {
      expect(getFinishInfoOptions([{ id: 1, title: '沙漠迷彩' }, { id: 2, title: '' }]))
        .toEqual([{ id: 1, label: '沙漠迷彩' }, { id: 2, label: '塗裝2' }])
    })
  })

  describe('getFinishInfoPurchaseInfoIds', () => {
    it('列出對應到這筆完成資訊的所有購買紀錄', () => {
      const purchaseInfos = [{ id: 10, finishInfoId: 1 }, { id: 11, finishInfoId: 2 }, { id: 12, finishInfoId: 1 }, { id: 13, finishInfoId: null }]
      expect(getFinishInfoPurchaseInfoIds(purchaseInfos, 1)).toEqual([10, 12])
    })
  })

  describe('applyFinishInfoPurchaseInfoIds', () => {
    const build = () => [
      { id: 10, finishInfoId: 1 as number | null },
      { id: 11, finishInfoId: 2 as number | null },
      { id: 12, finishInfoId: null as number | null },
    ]

    it('勾選的指向這筆完成資訊（含原本對應其他完成資訊的），原本對應但沒勾的清空', () => {
      const purchaseInfos = build()
      applyFinishInfoPurchaseInfoIds(purchaseInfos, 1, [11, 12])
      expect(purchaseInfos.map(info => info.finishInfoId)).toEqual([null, 1, 1])
    })
    it('全部取消勾選時只清掉對應這筆完成資訊的', () => {
      const purchaseInfos = build()
      applyFinishInfoPurchaseInfoIds(purchaseInfos, 1, [])
      expect(purchaseInfos.map(info => info.finishInfoId)).toEqual([null, 2, null])
    })
  })

  describe('shouldSuggestFinishInfoLink', () => {
    it('沒有實拍照、沒對應、且模型有完成資訊時提醒', () => {
      expect(shouldSuggestFinishInfoLink(false, null, [{ id: 1 }])).toBe(true)
    })
    it('有實拍照、已對應、或模型沒有完成資訊時不提醒', () => {
      expect(shouldSuggestFinishInfoLink(true, null, [{ id: 1 }])).toBe(false)
      expect(shouldSuggestFinishInfoLink(false, 1, [{ id: 1 }])).toBe(false)
      expect(shouldSuggestFinishInfoLink(false, null, [])).toBe(false)
    })
  })
})
