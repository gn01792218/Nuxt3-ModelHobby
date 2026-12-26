import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { isSameQuery, mergeQuery, QUERY_TEXT_MAX_LENGTH, readQueryCode, readQueryOption, readQueryText, tabQueryField, toQueryCode } from '~/utils/queryState'

const SORT_CODES = { latest: '最新上架', 'price-asc': '價格：低→高', 'price-desc': '價格：高→低' }

describe('readQueryText', () => {
    it('取出字串值，陣列只取第一個', () => {
        expect(readQueryText('戰車')).toBe('戰車')
        expect(readQueryText(['a', 'b'])).toBe('a')
    })
    it('沒有值或不是字串時回傳 undefined', () => {
        expect(readQueryText(undefined)).toBeUndefined()
        expect(readQueryText(null)).toBeUndefined()
        expect(readQueryText([null])).toBeUndefined()
    })
    it('超過長度上限時截斷', () => {
        expect(readQueryText('x'.repeat(QUERY_TEXT_MAX_LENGTH + 10))).toHaveLength(QUERY_TEXT_MAX_LENGTH)
        expect(readQueryText('abcdef', 3)).toBe('abc')
    })
})

describe('readQueryOption', () => {
    const options = ['戰車與車輛', '飛機'] as const
    it('只接受清單內的值', () => {
        expect(readQueryOption('飛機', options)).toBe('飛機')
        expect(readQueryOption('<script>', options)).toBeUndefined()
        expect(readQueryOption(undefined, options)).toBeUndefined()
    })
})

describe('readQueryCode / toQueryCode', () => {
    it('代碼與實際值互轉', () => {
        expect(readQueryCode('price-desc', SORT_CODES)).toBe('價格：高→低')
        expect(toQueryCode('價格：低→高', SORT_CODES)).toBe('price-asc')
    })
    it('不存在的代碼或值回傳 undefined', () => {
        expect(readQueryCode('unknown', SORT_CODES)).toBeUndefined()
        expect(readQueryCode('toString', SORT_CODES)).toBeUndefined()
        expect(toQueryCode('不存在', SORT_CODES)).toBeUndefined()
    })
})

describe('mergeQuery', () => {
    it('合併更新並保留其他參數', () => {
        expect(mergeQuery({ page: '2', type: '飛機' }, { type: '戰車與車輛', sort: 'price-desc' }))
            .toEqual({ page: '2', type: '戰車與車輛', sort: 'price-desc' })
    })
    it('空字串或 undefined 移除該參數', () => {
        expect(mergeQuery({ type: '飛機', keyword: 'tiger', sort: 'latest' }, { type: '', keyword: undefined }))
            .toEqual({ sort: 'latest' })
    })
})

describe('isSameQuery', () => {
    it('不管參數順序比較內容', () => {
        expect(isSameQuery({ a: '1', b: '2' }, { b: '2', a: '1' })).toBe(true)
        expect(isSameQuery({ a: '1' }, { a: '2' })).toBe(false)
        expect(isSameQuery({ a: '1' }, { a: '1', b: '2' })).toBe(false)
    })
    it('沒有值與 undefined 視為相同', () => {
        expect(isSameQuery({ a: undefined }, {})).toBe(true)
    })
})

describe('tabQueryField', () => {
  it('網址存分頁名稱，只接受既有分頁', () => {
    const field = tabQueryField(ref(0), ['待處理', '全部'])
    expect(field.fromQuery('全部')).toBe(1)
    expect(field.fromQuery('亂打')).toBeUndefined()
    expect(field.toQuery(1)).toBe('全部')
  })
})
