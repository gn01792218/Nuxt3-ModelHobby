import { describe, expect, it } from 'vitest'
import { pickFreshCache } from '~/utils/freshCache'

const MAX_AGE = 5 * 60 * 1000
const NOW = 1_000_000_000

describe('pickFreshCache', () => {
    it('沒有任何快取時回傳 undefined', () => {
        expect(pickFreshCache([], MAX_AGE, NOW)).toBeUndefined()
    })

    it('時限內的快取直接沿用', () => {
        expect(pickFreshCache([{ data: ['a'], fetchedAt: NOW - 1000 }], MAX_AGE, NOW)).toEqual(['a'])
    })

    it('剛好等於時限仍沿用，超過就重抓', () => {
        expect(pickFreshCache([{ data: ['a'], fetchedAt: NOW - MAX_AGE }], MAX_AGE, NOW)).toEqual(['a'])
        expect(pickFreshCache([{ data: ['a'], fetchedAt: NOW - MAX_AGE - 1 }], MAX_AGE, NOW)).toBeUndefined()
    })

    it('多份快取時挑最新的一份', () => {
        const result = pickFreshCache([
            { data: ['old'], fetchedAt: NOW - 3000 },
            { data: ['new'], fetchedAt: NOW - 1000 },
            { data: ['mid'], fetchedAt: NOW - 2000 },
        ], MAX_AGE, NOW)
        expect(result).toEqual(['new'])
    })

    it('略過沒有資料或沒有抓取時間的快取', () => {
        const result = pickFreshCache<string[]>([
            { data: null, fetchedAt: NOW },
            { data: ['no-time'], fetchedAt: null },
            { data: ['ok'], fetchedAt: NOW - 4000 },
        ], MAX_AGE, NOW)
        expect(result).toEqual(['ok'])
    })

    it('最新的已過期、舊的更過期時都不沿用', () => {
        const result = pickFreshCache([
            { data: ['a'], fetchedAt: NOW - MAX_AGE - 10 },
            { data: ['b'], fetchedAt: NOW - MAX_AGE - 20 },
        ], MAX_AGE, NOW)
        expect(result).toBeUndefined()
    })
})
