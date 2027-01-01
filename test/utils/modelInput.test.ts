import { describe, it, expect } from 'vitest'
import { EXTRA_COST_NAME_MAX_LENGTH, MAX_EXTRA_COSTS, MAX_SELLING_FEES, PURCHASE_INFO_NOTE_MAX_LENGTH, SELLING_NOTE_MAX_LENGTH, parseModelSizeInput, parseMyModelInput, parsePurchaseInfoInput } from '@/utils/modelInput'
import { Currency, ModelStatus, SizeUnit } from '~/types/model'

const validPurchaseInfo = {
  status: ModelStatus.未組裝,
  e_commerce_name: '淘寶',
  currency: Currency.RMB,
  price: 100,
  amount: 2,
}

describe('modelInput', () => {
  describe('parsePurchaseInfoInput', () => {
    it('只留下白名單欄位，id、modelId、finishInfoId、關聯資料一律忽略', () => {
      const result = parsePurchaseInfoInput({ ...validPurchaseInfo, id: 9, modelId: 3, finishInfoId: 7, listing: {} })
      expect(result.data).toEqual(validPurchaseInfo)
    })

    it('轉換型別：數字字串轉數字、日期字串轉 Date、賣出價格清空視為 0、匯率空值為 null', () => {
      const result = parsePurchaseInfoInput({
        ...validPurchaseInfo,
        price: '120.5',
        sellingPrice: null,
        exchangeRate: '',
        purchase_date: '2026-11-01T00:00:00.000Z',
        sellingDate: null,
      })
      expect(result.data).toMatchObject({ price: 120.5, sellingPrice: 0, exchangeRate: null, sellingDate: null })
      expect(result.data?.purchase_date).toEqual(new Date('2026-11-01T00:00:00.000Z'))
    })

    it('新增時缺必填欄位回傳錯誤', () => {
      const { price: _price, ...withoutPrice } = validPurchaseInfo
      expect(parsePurchaseInfoInput(withoutPrice).error).toBe('請輸入購買價格')
    })

    it('修改（partial）時沒帶的欄位不更動', () => {
      expect(parsePurchaseInfoInput({ sellingPrice: 1500, id: 1 }, { partial: true }).data).toEqual({ sellingPrice: 1500 })
    })

    it('通路說明只留給「其他」：其他通路清空，部分更新只送說明時忽略', () => {
      expect(parsePurchaseInfoInput({ sellingChannel: 'other', sellingChannelNote: '露天' }, { partial: true }).data)
        .toEqual({ sellingChannel: 'other', sellingChannelNote: '露天' })
      expect(parsePurchaseInfoInput({ sellingChannel: 'shopee', sellingChannelNote: '露天' }, { partial: true }).data)
        .toEqual({ sellingChannel: 'shopee', sellingChannelNote: null })
      expect(parsePurchaseInfoInput({ sellingChannelNote: '露天' }, { partial: true }).data).toEqual({})
    })

    it('備註保留換行、去頭尾空白，空白視為 null，超過上限回傳錯誤', () => {
      expect(parsePurchaseInfoInput({ note: '  盒損\n附贈品  ' }, { partial: true }).data).toEqual({ note: '盒損\n附贈品' })
      expect(parsePurchaseInfoInput({ note: '   ' }, { partial: true }).data).toEqual({ note: null })
      expect(parsePurchaseInfoInput({ note: 'a'.repeat(PURCHASE_INFO_NOTE_MAX_LENGTH) }, { partial: true }).data?.note).toHaveLength(PURCHASE_INFO_NOTE_MAX_LENGTH)
      expect(parsePurchaseInfoInput({ note: 'a'.repeat(PURCHASE_INFO_NOTE_MAX_LENGTH + 1) }, { partial: true }).error).toBe(`備註最多 ${PURCHASE_INFO_NOTE_MAX_LENGTH} 個字`)
      expect(parsePurchaseInfoInput({ note: 123 }, { partial: true }).error).toBe('備註格式不正確')
    })

    it('追加金額只挑允許的欄位，名稱去空白、日期與匯率可不帶', () => {
      const result = parsePurchaseInfoInput({ extraCosts: [
        { id: 9, purchaseInfoId: 1, name: ' 蝕刻片 ', price: '250', currency: 'tw' },
        { name: '木甲板', price: 20, currency: 'rmb', exchangeRate: 4.6, date: '2026-12-01T00:00:00.000Z' },
      ] }, { partial: true })
      expect(result.data).toEqual({ extraCosts: [
        { name: '蝕刻片', price: 250, currency: 'tw', exchangeRate: null, date: null },
        { name: '木甲板', price: 20, currency: 'rmb', exchangeRate: 4.6, date: new Date('2026-12-01T00:00:00.000Z') },
      ] })
      expect(parsePurchaseInfoInput({ extraCosts: [] }, { partial: true }).data).toEqual({ extraCosts: [] })
    })

    it('追加金額不合法時回傳指出第幾筆的錯誤', () => {
      expect(parsePurchaseInfoInput({ extraCosts: 'x' }, { partial: true }).error).toBe('追加金額格式不正確')
      expect(parsePurchaseInfoInput({ extraCosts: [{ name: ' ', price: 1, currency: 'tw' }] }, { partial: true }).error).toBe('請輸入第 1 筆追加金額的名稱')
      expect(parsePurchaseInfoInput({ extraCosts: [{ name: 'a'.repeat(EXTRA_COST_NAME_MAX_LENGTH + 1), price: 1, currency: 'tw' }] }, { partial: true }).error).toBe(`第 1 筆追加金額的名稱最多 ${EXTRA_COST_NAME_MAX_LENGTH} 個字`)
      expect(parsePurchaseInfoInput({ extraCosts: [{ name: 'a', price: 1, currency: 'tw' }, { name: 'b', price: null, currency: 'tw' }] }, { partial: true }).error).toBe('請輸入正確的第 2 筆追加金額的金額')
      expect(parsePurchaseInfoInput({ extraCosts: [{ name: 'a', price: -1, currency: 'tw' }] }, { partial: true }).error).toBe('請輸入正確的第 1 筆追加金額的金額')
      expect(parsePurchaseInfoInput({ extraCosts: [{ name: 'a', price: 1, currency: 'usd' }] }, { partial: true }).error).toBe('第 1 筆追加金額的幣種不正確')
      expect(parsePurchaseInfoInput({ extraCosts: [null] }, { partial: true }).error).toBe('追加金額格式不正確')
      const tooMany = Array.from({ length: MAX_EXTRA_COSTS + 1 }, () => ({ name: 'a', price: 1, currency: 'tw' }))
      expect(parsePurchaseInfoInput({ extraCosts: tooMany }, { partial: true }).error).toBe(`追加金額最多 ${MAX_EXTRA_COSTS} 筆`)
    })

    it('賣出手續費只挑名稱與金額，賣出備註去頭尾空白並限制長度', () => {
      expect(parsePurchaseInfoInput({ sellingFees: [{ id: 9, purchaseInfoId: 1, name: ' 成交手續費 ', price: '30', currency: 'rmb' }] }, { partial: true }).data)
        .toEqual({ sellingFees: [{ name: '成交手續費', price: 30 }] })
      expect(parsePurchaseInfoInput({ sellingFees: [{ name: 'a', price: -1 }] }, { partial: true }).error).toBe('請輸入正確的第 1 筆手續費的金額')
      const tooMany = Array.from({ length: MAX_SELLING_FEES + 1 }, () => ({ name: 'a', price: 1 }))
      expect(parsePurchaseInfoInput({ sellingFees: tooMany }, { partial: true }).error).toBe(`手續費最多 ${MAX_SELLING_FEES} 筆`)
      expect(parsePurchaseInfoInput({ sellingNote: '  ' }, { partial: true }).data).toEqual({ sellingNote: null })
      expect(parsePurchaseInfoInput({ sellingNote: 'a'.repeat(SELLING_NOTE_MAX_LENGTH + 1) }, { partial: true }).error).toBe(`賣出備註最多 ${SELLING_NOTE_MAX_LENGTH} 個字`)
    })

    it('不合法的值回傳錯誤', () => {
      expect(parsePurchaseInfoInput({ ...validPurchaseInfo, status: 99 }).error).toBe('狀態不正確')
      expect(parsePurchaseInfoInput({ ...validPurchaseInfo, amount: 0 }).error).toBe('請輸入正確的數量')
      expect(parsePurchaseInfoInput({ ...validPurchaseInfo, amount: 1.5 }).error).toBe('請輸入正確的數量')
      expect(parsePurchaseInfoInput({ ...validPurchaseInfo, price: -1 }).error).toBe('請輸入正確的購買價格')
      expect(parsePurchaseInfoInput({ ...validPurchaseInfo, currency: 'usd' }).error).toBe('購買幣種不正確')
      expect(parsePurchaseInfoInput({ ...validPurchaseInfo, purchase_date: 'not-a-date' }).error).toBe('購買日期格式不正確')
      expect(parsePurchaseInfoInput(null).error).toBe('資料格式不正確')
    })
  })

  describe('parseMyModelInput', () => {
    it('只留下白名單欄位，userId、id 與關聯資料一律忽略', () => {
      const result = parseMyModelInput({
        name_zh: '虎式戰車', name_en: '', theme: '二戰', imgs: [],
        id: 1, userId: 'someone-else', size: {}, purchase_infos: [], finish_infos: [], favoriteCount: 0,
      })
      expect(result.data).toEqual({ name_zh: '虎式戰車', name_en: '', theme: '二戰', imgs: [] })
    })

    it('中文名稱必填，修改時有帶也不能是空白', () => {
      expect(parseMyModelInput({ theme: '二戰' }).error).toBe('請輸入中文名稱')
      expect(parseMyModelInput({ name_zh: '  ' }, { partial: true }).error).toBe('請輸入中文名稱')
      expect(parseMyModelInput({ display_name: null }, { partial: true }).data).toEqual({ display_name: null })
    })

    it('型別不對回傳錯誤', () => {
      expect(parseMyModelInput({ name_zh: '虎式', imgs: [1] }).error).toBe('圖片格式不正確')
      expect(parseMyModelInput({ name_zh: '虎式', brand: 123 }).error).toBe('品牌格式不正確')
    })

    it('影片只接受 YouTube 影片 ID，去重複並限制支數', () => {
      expect(parseMyModelInput({ videos: ['dQw4w9WgXcQ', 'dQw4w9WgXcQ'] }, { partial: true }).data).toEqual({ videos: ['dQw4w9WgXcQ'] })
      expect(parseMyModelInput({ videos: ['https://youtu.be/dQw4w9WgXcQ'] }, { partial: true }).error).toBe('影片格式不正確')
      const tooMany = Array.from({ length: 11 }, (_, i) => `abcdefghi${String(i).padStart(2, '0')}`)
      expect(parseMyModelInput({ videos: tooMany }, { partial: true }).error).toBe('影片最多 10 支')
    })
  })

  describe('parseModelSizeInput', () => {
    it('只留下白名單欄位', () => {
      const result = parseModelSizeInput({ unit: SizeUnit.MM, width: 100, length: 200, height: null, id: 3, modelId: 9 })
      expect(result.data).toEqual({ unit: SizeUnit.MM, width: 100, length: 200, height: null })
    })

    it('單位不合法或缺尺寸回傳錯誤', () => {
      expect(parseModelSizeInput({ unit: 'inch', width: 1, length: 1 }).error).toBe('尺寸單位不正確')
      expect(parseModelSizeInput({ unit: SizeUnit.CM, width: 1 }).error).toBe('請輸入長度')
    })
  })
})
