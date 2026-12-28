import { describe, it, expect } from 'vitest'
import { collectExtraCostNames } from '@/utils/extraCostNames'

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
