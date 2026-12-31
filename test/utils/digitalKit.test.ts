import { describe, it, expect } from 'vitest'
import { ALL_TEST_GATES, testKit } from '../fixtures/digitalKit'
import {
    KIT_DECALS_MAX,
    KIT_GIFT_MESSAGE_MAX_LENGTH,
    cloneKitProgress,
    computeKitGateSegment,
    createInitialKitProgress,
    formatKitGrantResult,
    getCurrentKitStep,
    getKitAttachBlocker,
    getKitPartStatus,
    isKitComplete,
    isPartFree,
    parseKitGiftMessage,
    parseKitProgress,
    summarizeKitProgress,
    getKitGiftStatus,
    getKitSaveStoppedText,
    isKitSaveRetryable,
} from '~/utils/digitalKit'

const part = (id: string) => testKit.parts.find(item => item.id === id)!
const progress = (overrides: Partial<ReturnType<typeof createInitialKitProgress>> = {}) => ({ ...createInitialKitProgress(), ...overrides })

describe('剪湯口與零件狀態', () => {
    it('湯口全部剪斷才算取下', () => {
        expect(isPartFree(part('body'), ['body:0'])).toBe(false)
        expect(isPartFree(part('body'), ['body:0', 'body:1'])).toBe(true)
        expect(isPartFree(part('body'), new Set(['body:1', 'body:0']))).toBe(true)
    })
    it('零件狀態：板件上、已剪下、已組裝', () => {
        expect(getKitPartStatus(part('head'), progress())).toBe('runner')
        expect(getKitPartStatus(part('head'), progress({ cutGates: ['head:0'] }))).toBe('free')
        expect(getKitPartStatus(part('head'), progress({ cutGates: ['head:0'], assembled: ['head'] }))).toBe('assembled')
    })
    it('湯口延伸到最近的料架或外框', () => {
        const runner = testKit.runners[0]!
        expect(computeKitGateSegment(runner, part('body'), part('body').gates[0]!)).toEqual({ from: [-2, 1], to: [-3, 1] })
        expect(computeKitGateSegment(runner, part('body'), part('body').gates[1]!)).toEqual({ from: [-1, 1], to: [0, 1] })
        expect(computeKitGateSegment(runner, part('head'), part('head').gates[0]!)).toEqual({ from: [1.5, 1.4], to: [1.5, 2] })
        expect(computeKitGateSegment(runner, part('arm'), part('arm').gates[0]!)).toEqual({ from: [-1.5, -1.35], to: [-1.5, -2] })
    })
})

describe('組裝規則', () => {
    const allCut = { cutGates: ALL_TEST_GATES }
    it('沒剪下不能裝', () => {
        expect(getKitAttachBlocker(testKit, progress({ mode: 'free' }), 'body')).toContain('湯口')
    })
    it('自由模式：上一層零件要先裝', () => {
        expect(getKitAttachBlocker(testKit, progress({ mode: 'free', ...allCut }), 'head')).toBe('要先裝上「身體」')
        expect(getKitAttachBlocker(testKit, progress({ mode: 'free', ...allCut, assembled: ['body'] }), 'head')).toBeNull()
        //自由模式不限步驟：底座可以最後裝
        expect(getKitAttachBlocker(testKit, progress({ mode: 'free', ...allCut, assembled: ['body', 'head', 'arm'] }), 'stand')).toBeNull()
    })
    it('說明書模式：只能裝目前步驟的零件', () => {
        const state = progress({ mode: 'manual', ...allCut, assembled: ['body'] })
        expect(getCurrentKitStep(testKit, state.assembled)).toBe(0)
        expect(getKitAttachBlocker(testKit, state, 'head')).toContain('步驟 1')
        expect(getKitAttachBlocker(testKit, state, 'stand')).toBeNull()
        expect(getCurrentKitStep(testKit, ['body', 'stand'])).toBe(1)
        expect(getKitAttachBlocker(testKit, progress({ mode: 'manual', ...allCut, assembled: ['body', 'stand'] }), 'head')).toBeNull()
    })
    it('已經裝上的不能再裝', () => {
        expect(getKitAttachBlocker(testKit, progress({ mode: 'free', ...allCut, assembled: ['body'] }), 'body')).toBe('已經裝上了')
    })
    it('全部裝上才算完成、步驟回傳 -1', () => {
        expect(isKitComplete(testKit, ['body', 'head', 'arm'])).toBe(false)
        expect(isKitComplete(testKit, ['body', 'head', 'arm', 'stand'])).toBe(true)
        expect(getCurrentKitStep(testKit, ['body', 'head', 'arm', 'stand'])).toBe(-1)
    })
    it('完成度：剪下與組裝各佔一半', () => {
        expect(summarizeKitProgress(testKit, progress({ cutGates: ALL_TEST_GATES, sanded: ['body'], assembled: ['body', 'stand'] })))
            .toEqual({ cutParts: 4, sandedParts: 1, assembledParts: 2, totalParts: 4, percent: 75 })
    })
})

describe('parseKitProgress', () => {
    const valid = {
        mode: 'manual',
        stage: 'decal',
        cutGates: ALL_TEST_GATES,
        sanded: ['body', 'arm'],
        assembled: ['body', 'head'],
        paints: { body: { color: 'red', finish: 'gloss' } },
        decals: [{ uid: 'd1', decalId: 'star', partId: 'body', piece: 0, position: [0, 0, 0.5], normal: [0, 0, 1], size: 0.3, angle: 15 }],
    }
    it('合法的進度原樣接受', () => {
        expect(parseKitProgress(valid, testKit)).toEqual({ data: valid })
    })
    it('打磨：舊進度沒有欄位當成都沒打磨，只留已剪下的已知零件', () => {
        const { sanded: _, ...legacy } = valid
        expect(parseKitProgress(legacy, testKit).data?.sanded).toEqual([])
        const partial = { ...valid, cutGates: ['body:0', 'body:1'], assembled: [], decals: [], sanded: ['head', 'body', 'ghost'] }
        expect(parseKitProgress(partial, testKit).data?.sanded).toEqual(['body'])
        expect(parseKitProgress({ ...valid, sanded: 'body' }, testKit).error).toBeTruthy()
    })
    it('格式錯誤回傳錯誤', () => {
        expect(parseKitProgress(null, testKit).error).toBeTruthy()
        expect(parseKitProgress({ ...valid, stage: 'hack' }, testKit).error).toBeTruthy()
        expect(parseKitProgress({ ...valid, mode: 'god' }, testKit).error).toBeTruthy()
        expect(parseKitProgress({ ...valid, cutGates: 'body:0' }, testKit).error).toBeTruthy()
        expect(parseKitProgress({ ...valid, decals: [{ ...valid.decals[0], uid: '<script>' }] }, testKit).error).toBeTruthy()
        expect(parseKitProgress({ ...valid, decals: [{ ...valid.decals[0], position: [0, 0] }] }, testKit).error).toBeTruthy()
    })
    it('水貼張數有上限', () => {
        const decals = Array.from({ length: KIT_DECALS_MAX + 1 }, (_, index) => ({ ...valid.decals[0], uid: `d${index}` }))
        expect(parseKitProgress({ ...valid, decals }, testKit).error).toContain(`${KIT_DECALS_MAX}`)
    })
    it('不存在的湯口、零件、顏色、水貼會被濾掉', () => {
        const result = parseKitProgress({
            ...valid,
            cutGates: [...ALL_TEST_GATES, 'ghost:0', 'body:9', 'body:0'],
            assembled: ['body', 'ghost'],
            paints: { body: { color: 'gold', finish: 'gloss' }, head: { color: 'blue', finish: 'shiny' }, ghost: { color: 'red' } },
            decals: [{ ...valid.decals[0], decalId: 'skull' }],
        }, testKit)
        expect(result.data?.cutGates).toEqual(ALL_TEST_GATES)
        expect(result.data?.assembled).toEqual(['body'])
        expect(result.data?.paints).toEqual({ head: { color: 'blue', finish: 'matte' } })
        expect(result.data?.decals).toEqual([])
    })
    it('組裝依規則修正：沒剪下或上一層沒裝的不算，順序依零件排列', () => {
        expect(parseKitProgress({ ...valid, cutGates: ['head:0'], assembled: ['head'] }, testKit).data?.assembled).toEqual([])
        expect(parseKitProgress({ ...valid, assembled: ['head', 'body'] }, testKit).data?.assembled).toEqual(['body', 'head'])
    })
    it('水貼只能貼在已組裝的零件上，數值夾在範圍內、重複的識別碼只留一張', () => {
        const result = parseKitProgress({
            ...valid,
            decals: [
                { ...valid.decals[0], size: 99, angle: 999 },
                { ...valid.decals[0] },
                { ...valid.decals[0], uid: 'd2', partId: 'arm' },
            ],
        }, testKit)
        expect(result.data?.decals).toEqual([{ ...valid.decals[0], size: 1, angle: 180 }])
    })
})

describe('parseKitGiftMessage', () => {
    it('去掉控制字元、統一換行、限長度', () => {
        expect(parseKitGiftMessage(undefined)).toEqual({ data: '' })
        expect(parseKitGiftMessage('  謝謝\r\n\r\n\r\n支持\u0007！ ')).toEqual({ data: '謝謝\n\n支持 ！' })
        expect(parseKitGiftMessage(123).error).toBeTruthy()
        expect(parseKitGiftMessage('字'.repeat(KIT_GIFT_MESSAGE_MAX_LENGTH + 1)).error).toBeTruthy()
    })
})

describe('其他', () => {
    it('cloneKitProgress 產生獨立的複本', () => {
        const original = progress({ paints: { body: { color: 'red', finish: 'matte' } } })
        const copy = cloneKitProgress(original)
        copy.paints.body!.color = 'blue'
        expect(original.paints.body!.color).toBe('red')
    })
    it('formatKitGrantResult', () => {
        expect(formatKitGrantResult({ granted: 2, skipped: 0, unavailableUsers: 0 })).toBe('已送給 2 位會員')
        expect(formatKitGrantResult({ granted: 1, skipped: 1, unavailableUsers: 1 })).toBe('已送給 1 位會員，1 位先前已收過，1 位因帳號已刪除或 Email 未驗證而略過')
    })
})

describe('自動存檔失敗與禮物狀態', () => {
    it('網路、伺服器錯誤、逾時、頻率限制才重試', () => {
        expect([null, 500, 503, 408, 429].every(isKitSaveRetryable)).toBe(true)
        expect([400, 401, 404, 409].some(isKitSaveRetryable)).toBe(false)
    })
    it('停止存檔的原因', () => {
        expect(getKitSaveStoppedText(404)).toContain('收回')
        expect(getKitSaveStoppedText(401)).toContain('登入')
        expect(getKitSaveStoppedText(400)).toContain('重新整理')
    })
    it('禮物狀態', () => {
        expect(getKitGiftStatus({ openedAt: null, completedAt: null })).toBe('unopened')
        expect(getKitGiftStatus({ openedAt: '2026-01-01', completedAt: null })).toBe('building')
        expect(getKitGiftStatus({ openedAt: '2026-01-01', completedAt: '2026-01-02' })).toBe('completed')
    })
})
