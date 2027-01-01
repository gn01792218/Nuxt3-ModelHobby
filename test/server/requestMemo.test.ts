import { describe, it, expect, vi } from 'vitest'
import { memoizeInContext } from '~/server/utils/requestMemo'

describe('memoizeInContext', () => {
    it('同一個 context 只執行一次，同時呼叫共用同一個 Promise', async () => {
        const context: Record<string, unknown> = {}
        const load = vi.fn(async () => ({ id: 'u1' }))
        const [a, b] = await Promise.all([memoizeInContext(context, 'user', load), memoizeInContext(context, 'user', load)])
        const c = await memoizeInContext(context, 'user', load)
        expect(load).toHaveBeenCalledTimes(1)
        expect(a).toBe(b)
        expect(c).toBe(a)
    })

    it('結果是 null（未登入）也會快取，不再重新執行', async () => {
        const context: Record<string, unknown> = {}
        const load = vi.fn(async () => null)
        expect(await memoizeInContext(context, 'user', load)).toBeNull()
        expect(await memoizeInContext(context, 'user', load)).toBeNull()
        expect(load).toHaveBeenCalledTimes(1)
    })

    it('不同 context（不同請求）各自執行', async () => {
        const load = vi.fn(async () => 1)
        await memoizeInContext({}, 'user', load)
        await memoizeInContext({}, 'user', load)
        expect(load).toHaveBeenCalledTimes(2)
    })
})
