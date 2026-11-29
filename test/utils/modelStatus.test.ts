import { describe, it, expect } from 'vitest'
import {
  isInStatus,
  getStatusAmount,
  filterModelsByStatus,
  sumStatusAmount,
  sumTotalAmount,
  isAllInStatus,
  getStatusAmounts,
  getTabStatusAmounts,
  isValidModelStatus,
  isValidSplit,
  isValidSplitAmount,
} from '@/utils/modelStatus'
import { hasFinishedGallery } from '@/utils/modelShowcase'
import { ModelStatus, type Model } from '~/types/model'
import type { PurchaseInfo } from '~/types/purchaseInfo'
import { myModels, unStockIn, unFinished, mixed, soldAtLoss, allCompleted, noPurchaseInfo, unStockInAndUnFinished } from '../fixtures/myModels'

function buildInfo(status: ModelStatus, amount = 1): PurchaseInfo {
  return { status, amount } as PurchaseInfo
}

function buildModel(purchase_infos?: PurchaseInfo[]): Model {
  return { purchase_infos } as Model
}

describe('modelStatus', () => {
  describe('isInStatus', () => {
    it('should include 未入庫 when checking 未組裝', () => {
      expect(isInStatus(buildInfo(ModelStatus.未入庫), ModelStatus.未組裝)).toBe(true)
      expect(isInStatus(buildInfo(ModelStatus.未組裝), ModelStatus.未組裝)).toBe(true)
      expect(isInStatus(buildInfo(ModelStatus.已組裝), ModelStatus.未組裝)).toBe(false)
    })

    it('should require exact match for other statuses', () => {
      expect(isInStatus(buildInfo(ModelStatus.已賣出), ModelStatus.已賣出)).toBe(true)
      expect(isInStatus(buildInfo(ModelStatus.未組裝), ModelStatus.未入庫)).toBe(false)
    })
  })

  describe('getStatusAmount', () => {
    it('should sum amounts of purchase infos in the status', () => {
      const model = buildModel([
        buildInfo(ModelStatus.已組裝, 2),
        buildInfo(ModelStatus.已賣出, 1),
        buildInfo(ModelStatus.已組裝, 3),
      ])
      expect(getStatusAmount(model, ModelStatus.已組裝)).toBe(5)
      expect(getStatusAmount(model, ModelStatus.未入庫)).toBe(0)
    })

    it('should return 0 when model has no purchase infos', () => {
      expect(getStatusAmount(buildModel(), ModelStatus.已組裝)).toBe(0)
    })
  })

  describe('filterModelsByStatus / sumStatusAmount / sumTotalAmount', () => {
    const modelA = buildModel([buildInfo(ModelStatus.已組裝, 2), buildInfo(ModelStatus.已賣出, 1)])
    const modelB = buildModel([buildInfo(ModelStatus.未入庫, 4)])

    it('should only keep models with amount in the status', () => {
      expect(filterModelsByStatus([modelA, modelB], ModelStatus.已賣出)).toEqual([modelA])
      expect(filterModelsByStatus([modelA, modelB], ModelStatus.未組裝)).toEqual([modelB])
    })

    it('should sum amounts across models', () => {
      expect(sumStatusAmount([modelA, modelB], ModelStatus.已組裝)).toBe(2)
      expect(sumTotalAmount([modelA, modelB])).toBe(7)
    })
  })

  describe('isAllInStatus', () => {
    it('should be true only when every purchase info has the status', () => {
      expect(isAllInStatus(buildModel([buildInfo(ModelStatus.完成品), buildInfo(ModelStatus.完成品)]), ModelStatus.完成品)).toBe(true)
      expect(isAllInStatus(buildModel([buildInfo(ModelStatus.完成品), buildInfo(ModelStatus.已賣出)]), ModelStatus.完成品)).toBe(false)
      expect(isAllInStatus(buildModel(), ModelStatus.完成品)).toBe(false)
    })
  })

  describe('getStatusAmounts', () => {
    it('should list exact status amounts in enum order and skip zero', () => {
      const model = buildModel([
        buildInfo(ModelStatus.已賣出, 1),
        buildInfo(ModelStatus.未入庫, 2),
        buildInfo(ModelStatus.已賣出, 2),
      ])
      expect(getStatusAmounts(model)).toEqual([
        { status: ModelStatus.未入庫, label: '未入庫', amount: 2 },
        { status: ModelStatus.已賣出, label: '已賣出', amount: 3 },
      ])
    })
  })

  describe('以 fixtures/myModels 情境驗證頁籤、卡片、展示', () => {
    const names = (models: Model[]) => models.map(model => model.name_zh)

    it('各頁籤出現的模型（未組裝包含未入庫）', () => {
      expect(names(filterModelsByStatus(myModels, ModelStatus.未組裝))).toEqual(['虎式戰車', '豹式戰車', '零式戰鬥機', '四號戰車'])
      expect(names(filterModelsByStatus(myModels, ModelStatus.已組裝))).toEqual(['零式戰鬥機'])
      expect(names(filterModelsByStatus(myModels, ModelStatus.未入庫))).toEqual(['虎式戰車', '四號戰車'])
      expect(names(filterModelsByStatus(myModels, ModelStatus.已賣出))).toEqual(['零式戰鬥機', '鋼彈', '雪曼戰車'])
    })

    it('頁籤括號與統計區的件數', () => {
      expect(sumStatusAmount(myModels, ModelStatus.未組裝)).toBe(6)
      expect(sumStatusAmount(myModels, ModelStatus.已組裝)).toBe(1)
      expect(sumStatusAmount(myModels, ModelStatus.未入庫)).toBe(2)
      expect(sumStatusAmount(myModels, ModelStatus.已賣出)).toBe(4)
      // 目前共有 12 個模型 - 賣出 4 = 8
      expect(sumTotalAmount(myModels)).toBe(12)
    })

    it('頁籤卡片如實列出該頁籤內各狀態件數', () => {
      const lines = (model: Model, tab: ModelStatus) => getTabStatusAmounts(model, tab).map(item => `${item.label} ×${item.amount}`)
      // 未組裝頁籤：未入庫照實顯示為未入庫
      expect(lines(unStockIn, ModelStatus.未組裝)).toEqual(['未入庫 ×1'])
      expect(lines(unFinished, ModelStatus.未組裝)).toEqual(['未組裝 ×2'])
      expect(lines(mixed, ModelStatus.未組裝)).toEqual(['未組裝 ×1'])
      expect(lines(unStockInAndUnFinished, ModelStatus.未組裝)).toEqual(['未入庫 ×1', '未組裝 ×1'])
      // 其他頁籤只列該狀態
      expect(lines(unStockInAndUnFinished, ModelStatus.未入庫)).toEqual(['未入庫 ×1'])
      expect(lines(mixed, ModelStatus.已組裝)).toEqual(['已組裝 ×1'])
      expect(lines(mixed, ModelStatus.已賣出)).toEqual(['已賣出 ×1'])
      expect(lines(soldAtLoss, ModelStatus.已賣出)).toEqual(['已賣出 ×2'])
    })

    it('全部是完成品或沒有購買資訊的模型不出現在任何頁籤', () => {
      const tabs = [ModelStatus.未組裝, ModelStatus.已組裝, ModelStatus.未入庫, ModelStatus.已賣出]
      tabs.forEach(status => {
        expect(filterModelsByStatus(myModels, status)).not.toContain(allCompleted)
        expect(filterModelsByStatus(myModels, status)).not.toContain(noPurchaseInfo)
      })
    })

    it('搜尋彈窗卡片列出各狀態件數', () => {
      expect(getStatusAmounts(mixed).map(item => `${item.label} ×${item.amount}`)).toEqual(['未組裝 ×1', '已組裝 ×1', '已賣出 ×1'])
      expect(getStatusAmounts(unStockIn).map(item => `${item.label} ×${item.amount}`)).toEqual(['未入庫 ×1'])
      expect(getStatusAmounts(noPurchaseInfo)).toEqual([])
    })

    it('本月完成排除全部是完成品的模型', () => {
      expect(isAllInStatus(allCompleted, ModelStatus.完成品)).toBe(true)
      expect(isAllInStatus(mixed, ModelStatus.完成品)).toBe(false)
    })

    it('展示用途只看有沒有完成照', () => {
      expect(names(myModels.filter(hasFinishedGallery))).toEqual(['零式戰鬥機', '大和號'])
    })
  })

  describe('isValidModelStatus', () => {
    it('should accept enum values only', () => {
      expect(isValidModelStatus(ModelStatus.未入庫)).toBe(true)
      expect(isValidModelStatus(ModelStatus.已賣出)).toBe(true)
      expect(isValidModelStatus(9)).toBe(false)
      expect(isValidModelStatus(1.5)).toBe(false)
      expect(isValidModelStatus(NaN)).toBe(false)
      expect(isValidModelStatus(undefined)).toBe(false)
      expect(isValidModelStatus('已賣出')).toBe(false)
    })
  })

  describe('isValidSplit', () => {
    const origin = { amount: 3, status: ModelStatus.未組裝 }

    it('should accept a valid amount with a different valid status', () => {
      expect(isValidSplit(origin, 1, ModelStatus.已賣出)).toBe(true)
    })

    it('should reject the same status, invalid status or invalid amount', () => {
      expect(isValidSplit(origin, 1, ModelStatus.未組裝)).toBe(false)
      expect(isValidSplit(origin, 1, 9)).toBe(false)
      expect(isValidSplit(origin, 1, undefined)).toBe(false)
      expect(isValidSplit(origin, 3, ModelStatus.已賣出)).toBe(false)
    })
  })

  describe('isValidSplitAmount', () => {
    it('should accept positive integers smaller than the total', () => {
      expect(isValidSplitAmount(3, 1)).toBe(true)
      expect(isValidSplitAmount(3, 2)).toBe(true)
    })

    it('should reject zero, the full amount, larger amounts and decimals', () => {
      expect(isValidSplitAmount(3, 0)).toBe(false)
      expect(isValidSplitAmount(3, 3)).toBe(false)
      expect(isValidSplitAmount(3, 4)).toBe(false)
      expect(isValidSplitAmount(3, 1.5)).toBe(false)
      expect(isValidSplitAmount(1, 1)).toBe(false)
    })
  })
})
