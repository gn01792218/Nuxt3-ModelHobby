import { describe, it, expect } from 'vitest'
import { SHIPPING_FEE_LIMITS, getEnabledShippingMethods, getMinCvsShippingFee, getShippingFee, getShippingFeeRows, parseShippingFeeTable, parseStoredShippingFeeTable, pickCvsShippingMethods } from '@/utils/shippingFee'

//級距標籤的金額用 toLocaleString 加千分位，期望值用同一個格式化算出，不寫死 ICU 輸出
const n = (value: number) => value.toLocaleString('en-US')
import { ALL_SHIPPING_METHODS, DEFAULT_SHIPPING_FEE_TABLE as table, ShippingMethod, type ShippingFeeTable } from '~/data/shop'

const S = ShippingMethod.SEVEN_ELEVEN
const F = ShippingMethod.全家

describe('shippingFee', () => {
  describe('getShippingFee', () => {
    it('should be free for 面交', () => {
      expect(getShippingFee(ShippingMethod.面交, 10000, table)).toBe(0)
    })

    it('should follow 7-11 tiers including boundaries', () => {
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 0, table)).toBe(60)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 1000, table)).toBe(60)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 1001, table)).toBe(70)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 3000, table)).toBe(80)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 4000, table)).toBe(90)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 4001, table)).toBe(100)
      expect(getShippingFee(ShippingMethod.SEVEN_ELEVEN, 99999, table)).toBe(100)
    })

    it('should follow 全家 tiers', () => {
      expect(getShippingFee(ShippingMethod.全家, 1000, table)).toBe(60)
      expect(getShippingFee(ShippingMethod.全家, 2500, table)).toBe(70)
      expect(getShippingFee(ShippingMethod.全家, 3001, table)).toBe(80)
      expect(getShippingFee(ShippingMethod.全家, 8000, table)).toBe(80)
    })
  })

  it('getMinCvsShippingFee 取兩家超商最低的運費', () => {
    expect(getMinCvsShippingFee(table)).toBe(60)
    expect(getMinCvsShippingFee({ ...table, [ShippingMethod.全家]: [{ maxAmount: null, fee: 45 }] })).toBe(45)
  })
  it('getMinCvsShippingFee 只看指定的超商，沒有超商時回傳 null', () => {
    const cheapFamily = { ...table, [ShippingMethod.全家]: [{ maxAmount: null, fee: 45 }] }
    expect(getMinCvsShippingFee(cheapFamily, [ShippingMethod.SEVEN_ELEVEN])).toBe(60)
    expect(getMinCvsShippingFee(cheapFamily, [])).toBeNull()
  })

  describe('getShippingFeeRows', () => {
    it('should merge both stores into labeled rows', () => {
      const rows = getShippingFeeRows(table)
      expect(rows).toHaveLength(5)
      expect(rows[0]).toEqual({ label: `${n(1000)} 元以下`, fees: { [S]: 60, [F]: 60 } })
      expect(rows[1]).toEqual({ label: `${n(1001)} ~ ${n(2000)} 元`, fees: { [S]: 70, [F]: 70 } })
      expect(rows[4]).toEqual({ label: `${n(4001)} 元以上`, fees: { [S]: 100, [F]: 80 } })
    })

    it('兩家級距上限不同時，依兩家所有上限切出區間', () => {
      const custom: ShippingFeeTable = {
        [ShippingMethod.SEVEN_ELEVEN]: [{ maxAmount: 1000, fee: 60 }, { maxAmount: null, fee: 80 }],
        [ShippingMethod.全家]: [{ maxAmount: 2000, fee: 65 }, { maxAmount: null, fee: 75 }],
        [ShippingMethod.賣貨便]: 38,
        disabledMethods: [],
      }
      expect(getShippingFeeRows(custom)).toEqual([
        { label: `${n(1000)} 元以下`, fees: { [S]: 60, [F]: 65 } },
        { label: `${n(1001)} ~ ${n(2000)} 元`, fees: { [S]: 80, [F]: 65 } },
        { label: `${n(2001)} 元以上`, fees: { [S]: 80, [F]: 75 } },
      ])
      //只列一家時只依那一家的級距切區間
      expect(getShippingFeeRows(custom, [F])).toEqual([
        { label: `${n(2000)} 元以下`, fees: { [F]: 65 } },
        { label: `${n(2001)} 元以上`, fees: { [F]: 75 } },
      ])
    })

    it('兩家都只有一級時顯示不限金額', () => {
      const flat: ShippingFeeTable = {
        [ShippingMethod.SEVEN_ELEVEN]: [{ maxAmount: null, fee: 60 }],
        [ShippingMethod.全家]: [{ maxAmount: null, fee: 55 }],
        [ShippingMethod.賣貨便]: 38,
        disabledMethods: [],
      }
      expect(getShippingFeeRows(flat)).toEqual([{ label: '不限金額', fees: { [S]: 60, [F]: 55 } }])
    })
  })

  describe('parseShippingFeeTable', () => {
    const tiers = (list: [number | null, number][]) => list.map(([maxAmount, fee]) => ({ maxAmount, fee }))
    const withSeven = (list: [number | null, number][]) => ({ ...table, [ShippingMethod.SEVEN_ELEVEN]: tiers(list) })

    it('合法的級距表原樣回傳，最後一級強制為以上不限', () => {
      expect(parseShippingFeeTable(table)).toEqual({ data: table })
      expect(parseShippingFeeTable(withSeven([[1000, 60], [5000, 90]])).data?.[ShippingMethod.SEVEN_ELEVEN]).toEqual(tiers([[1000, 60], [null, 90]]))
    })

    it('格式不對或缺少超商時回錯誤', () => {
      expect(parseShippingFeeTable(null).error).toBeDefined()
      expect(parseShippingFeeTable({ [ShippingMethod.SEVEN_ELEVEN]: table[ShippingMethod.SEVEN_ELEVEN] }).error).toContain('全家')
      expect(parseShippingFeeTable(withSeven([])).error).toContain('至少要有一個')
    })

    it('級距數量有上限', () => {
      const many = Array.from({ length: SHIPPING_FEE_LIMITS.maxTiers + 1 }, (_, index): [number | null, number] => [(index + 1) * 1000, 60])
      expect(parseShippingFeeTable(withSeven(many)).error).toContain(`最多 ${SHIPPING_FEE_LIMITS.maxTiers} 個`)
    })

    it('運費要是範圍內的整數', () => {
      expect(parseShippingFeeTable(withSeven([[null, -1]])).error).toContain('運費')
      expect(parseShippingFeeTable(withSeven([[null, 60.5]])).error).toContain('運費')
      expect(parseShippingFeeTable(withSeven([[null, SHIPPING_FEE_LIMITS.maxFee + 1]])).error).toContain('運費')
      expect(parseShippingFeeTable(withSeven([[null, 0]])).error).toBeUndefined()
    })

    it('非最後一級的上限要是正整數且由小到大', () => {
      expect(parseShippingFeeTable(withSeven([[null, 60], [null, 70]])).error).toContain('第 1 級的商品總額上限')
      expect(parseShippingFeeTable(withSeven([[0, 60], [null, 70]])).error).toContain('第 1 級的商品總額上限')
      expect(parseShippingFeeTable(withSeven([[2000, 60], [2000, 70], [null, 80]])).error).toContain('第 2 級的商品總額上限要大於上一級')
      expect(parseShippingFeeTable(withSeven([[SHIPPING_FEE_LIMITS.maxAmount + 1, 60], [null, 70]])).error).toContain('商品總額上限')
    })
  })
})

describe('賣貨便運費', () => {
  it('每筆固定，不看商品總額', () => {
    expect(getShippingFee(ShippingMethod.賣貨便, 0, table)).toBe(table[ShippingMethod.賣貨便])
    expect(getShippingFee(ShippingMethod.賣貨便, 99999, table)).toBe(table[ShippingMethod.賣貨便])
  })
  it('運費表要有賣貨便的整數運費', () => {
    const { [ShippingMethod.賣貨便]: _fee, ...withoutMyship } = table
    expect(parseShippingFeeTable(withoutMyship).error).toContain('賣貨便')
    expect(parseShippingFeeTable({ ...table, [ShippingMethod.賣貨便]: 38.5 }).error).toContain('賣貨便')
    expect(parseShippingFeeTable({ ...table, [ShippingMethod.賣貨便]: 45 }).data?.[ShippingMethod.賣貨便]).toBe(45)
  })
  it('資料庫裡舊版沒有賣貨便運費的資料：補預設值，超商級距照用', () => {
    const { [ShippingMethod.賣貨便]: _fee, ...old } = { ...table, [ShippingMethod.SEVEN_ELEVEN]: [{ maxAmount: null, fee: 65 }] }
    const result = parseStoredShippingFeeTable(old)
    expect(result.data?.[ShippingMethod.SEVEN_ELEVEN]).toEqual([{ maxAmount: null, fee: 65 }])
    expect(result.data?.[ShippingMethod.賣貨便]).toBe(table[ShippingMethod.賣貨便])
    expect(parseStoredShippingFeeTable({ ...table, [ShippingMethod.賣貨便]: 45 }).data?.[ShippingMethod.賣貨便]).toBe(45)
    expect(parseStoredShippingFeeTable(null).error).toBeDefined()
  })
})

describe('取貨方式的啟用', () => {
  it('沒帶 disabledMethods（含資料庫舊資料）時全部啟用', () => {
    const { disabledMethods: _disabled, ...old } = table
    expect(parseShippingFeeTable(old).data?.disabledMethods).toEqual([])
    expect(parseStoredShippingFeeTable(old).data?.disabledMethods).toEqual([])
  })
  it('關閉的方式依固定順序去重，只收既有的取貨方式', () => {
    const parsed = parseShippingFeeTable({ ...table, disabledMethods: [ShippingMethod.賣貨便, ShippingMethod.面交, ShippingMethod.賣貨便] })
    expect(parsed.data?.disabledMethods).toEqual([ShippingMethod.面交, ShippingMethod.賣貨便])
    expect(parseShippingFeeTable({ ...table, disabledMethods: ['黑貓'] }).error).toContain('取貨方式')
    expect(parseShippingFeeTable({ ...table, disabledMethods: '面交' }).error).toContain('取貨方式')
  })
  it('至少要啟用一種取貨方式', () => {
    expect(parseShippingFeeTable({ ...table, disabledMethods: ALL_SHIPPING_METHODS }).error).toContain('至少要啟用一種')
  })
  it('getEnabledShippingMethods 排除關閉的方式，pickCvsShippingMethods 只留超商', () => {
    const enabled = getEnabledShippingMethods({ ...table, disabledMethods: [ShippingMethod.全家] })
    expect(enabled).toEqual([ShippingMethod.面交, ShippingMethod.SEVEN_ELEVEN, ShippingMethod.賣貨便])
    expect(pickCvsShippingMethods(enabled)).toEqual([ShippingMethod.SEVEN_ELEVEN])
  })
})
