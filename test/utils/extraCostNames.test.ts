import { describe, it, expect } from 'vitest'
import { COMMON_SELLING_FEE_NAMES, collectExtraCostNames, collectSellingFeeNames } from '@/utils/extraCostNames'

const model = (...names: string[][]) => ({ purchase_infos: names.map(list => ({ extraCosts: list.map(name => ({ name })) })) })

describe('collectExtraCostNames', () => {
  it('依使用次數排序、去空白與重複', () => {
    const models = [model(['蝕刻片', ' 木甲板 ']), model(['木甲板', '水貼'], ['木甲板']), { purchase_infos: undefined }]
    const names = collectExtraCostNames(models)
    expect(names[0]).toBe('木甲板')
    expect([...names].sort()).toEqual(['木甲板', '水貼', '蝕刻片'].sort())
  })

  it('略過空白名稱並限制數量', () => {
    expect(collectExtraCostNames([model(['  ', 'a', 'b', 'c'])], 2)).toHaveLength(2)
    expect(collectExtraCostNames([model(['  '])])).toEqual([])
  })
})

describe('collectSellingFeeNames', () => {
  const feeModel = (...names: string[]) => ({ purchase_infos: [{ sellingFees: names.map(name => ({ name })), extraCosts: [{ name: '蝕刻片' }] }] })
  it('填過的手續費名稱在前，補上常見名稱且不重複，不混入追加金額名稱', () => {
    const names = collectSellingFeeNames([feeModel('蝦皮手續費', '金流服務費'), feeModel('蝦皮手續費')])
    expect(names[0]).toBe('蝦皮手續費')
    expect(names).not.toContain('蝕刻片')
    expect(names.filter(name => name === '金流服務費')).toHaveLength(1)
    expect(names).toEqual(expect.arrayContaining(COMMON_SELLING_FEE_NAMES))
  })
  it('沒填過時只有常見名稱', () => {
    expect(collectSellingFeeNames([])).toEqual(COMMON_SELLING_FEE_NAMES)
  })
})
