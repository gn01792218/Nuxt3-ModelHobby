import { describe, it, expect } from 'vitest'
import { serializeFormState, shouldConfirmLeave } from '@/utils/formState'

describe('serializeFormState', () => {
  it('數字與數字字串、空字串與 null/undefined 視為相同', () => {
    expect(serializeFormState({ price: 100, title: '' })).toBe(serializeFormState({ price: '100', title: null }))
    expect(serializeFormState({ note: undefined })).toBe(serializeFormState({ note: '' }))
  })

  it('內容不同時結果不同', () => {
    expect(serializeFormState({ price: 100 })).not.toBe(serializeFormState({ price: 101 }))
    expect(serializeFormState([1, 2])).not.toBe(serializeFormState([1]))
  })

  it('檔案只比檔名與大小', () => {
    const a = new File(['abc'], 'a.jpg')
    expect(serializeFormState([a])).toBe(serializeFormState([new File(['xyz'], 'a.jpg')]))
    expect(serializeFormState([a])).not.toBe(serializeFormState([new File(['abcd'], 'a.jpg')]))
  })

  it('日期依時間比較', () => {
    expect(serializeFormState({ d: new Date('2026-01-01') })).toBe(serializeFormState({ d: new Date('2026-01-01') }))
    expect(serializeFormState({ d: new Date('2026-01-01') })).not.toBe(serializeFormState({ d: new Date('2026-01-02') }))
  })
})

describe('shouldConfirmLeave', () => {
  it('有未儲存修改且換到其他頁面時才確認', () => {
    expect(shouldConfirmLeave('/shop', '/User/MyModel/Shop', true)).toBe(true)
    expect(shouldConfirmLeave('/shop', '/User/MyModel/Shop', false)).toBe(false)
  })

  it('只改網址參數（同一頁）不確認', () => {
    expect(shouldConfirmLeave('/User/MyModel/Shop', '/User/MyModel/Shop', true)).toBe(false)
  })
})
