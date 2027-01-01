import { describe, it, expect } from 'vitest'
import { ALL_TEST_GATES, testKit } from '../fixtures/digitalKit'
import {
    KIT_DECALS_MAX,
    applyKitPaint,
    canReuseKitPaint,
    getKitZoneHex,
    describeKitNextAction,
    getKitJointParts,
    getKitCoachTipId,
    getKitNextStage,
    getKitNextAction,
    getKitPaint,
    getKitStages,
    kitPaintKey,
    KIT_GIFT_MESSAGE_MAX_LENGTH,
    cloneKitProgress,
    computeKitGateSegment,
    createInitialKitProgress,
    formatKitGrantResult,
    KIT_GIFT_TITLE_MAX_LENGTH,
    KIT_STOCK_LIMIT_MAX,
    getKitGiftCopyLabel,
    groupKitGifts,
    getKitStockRemaining,
    getAdminKitRemaining,
    getAdminKitUsed,
    numberKitGiftCopies,
    parseKitGiftTitle,
    parseKitStockLimit,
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
        expect(getKitAttachBlocker(testKit, progress(), 'body')).toContain('湯口')
    })
    it('上一層零件要先裝', () => {
        expect(getKitAttachBlocker(testKit, progress(allCut), 'head')).toBe('要先裝上「身體」')
        expect(getKitAttachBlocker(testKit, progress({ ...allCut, assembled: ['body'] }), 'head')).toBeNull()
    })
    it('不限說明書步驟：還在步驟 1 也能先裝後面步驟的零件，底座可以最後裝', () => {
        const state = progress({ ...allCut, assembled: ['body'] })
        expect(getCurrentKitStep(testKit, state.assembled)).toBe(0)
        expect(getKitAttachBlocker(testKit, state, 'head')).toBeNull()
        expect(getKitAttachBlocker(testKit, progress({ ...allCut, assembled: ['body', 'head', 'arm'] }), 'stand')).toBeNull()
        expect(getCurrentKitStep(testKit, ['body', 'stand'])).toBe(1)
    })
    it('已經裝上的不能再裝', () => {
        expect(getKitAttachBlocker(testKit, progress({ ...allCut, assembled: ['body'] }), 'body')).toBe('已經裝上了')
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
        stage: 'decal',
        cutGates: ALL_TEST_GATES,
        sanded: ['body', 'arm'],
        assembled: ['body', 'head'],
        paints: { body: { color: 'red', finish: 'gloss' } },
        decals: [{ uid: 'd1', decalId: 'star', partId: 'body', piece: 0, position: [0, 0, 0.5], normal: [0, 0, 1], size: 0.3, angle: 15 }],
        poses: { arm: 30 },
    }
    it('合法的進度原樣接受', () => {
        expect(parseKitProgress(valid, testKit)).toEqual({ data: valid })
    })
    it('舊進度的組裝方式（mode）不保留，不論值是什麼', () => {
        expect(parseKitProgress({ ...valid, mode: 'manual' }, testKit)).toEqual({ data: valid })
        expect(parseKitProgress({ ...valid, mode: 'god' }, testKit)).toEqual({ data: valid })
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
    it('舊進度的剪零件階段併進組裝、沒有姿勢欄位當成都是 0', () => {
        expect(parseKitProgress({ ...valid, stage: 'cut' }, testKit).data?.stage).toBe('build')
        const { poses: _, ...legacy } = valid
        expect(parseKitProgress(legacy, testKit).data?.poses).toEqual({})
    })
    it('分色：只收零件有的塗裝區', () => {
        const paints = { 'head/face': { color: 'red', finish: 'gloss' }, 'head/nose': { color: 'red', finish: 'gloss' }, 'body/face': { color: 'red', finish: 'gloss' } }
        expect(parseKitProgress({ ...valid, paints }, testKit).data?.paints).toEqual({ 'head/face': { color: 'red', finish: 'gloss' } })
    })
    it('姿勢：只收有關節的零件，角度夾在範圍內、0 不存', () => {
        const poses = { arm: 999, head: 10, body: 5, ghost: 1, stand: 'x' }
        expect(parseKitProgress({ ...valid, poses }, testKit).data?.poses).toEqual({ arm: 90 })
        expect(parseKitProgress({ ...valid, poses: { arm: 0 } }, testKit).data?.poses).toEqual({})
        expect(parseKitProgress({ ...valid, poses: { arm: 12.345 } }, testKit).data?.poses).toEqual({ arm: 12.3 })
        expect(parseKitProgress({ ...valid, poses: [] }, testKit).error).toBeTruthy()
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
        expect(formatKitGrantResult({ granted: 2, unavailableUsers: 0 })).toBe('已送給 2 位會員')
        expect(formatKitGrantResult({ granted: 1, unavailableUsers: 1 })).toBe('已送給 1 位會員，1 位因帳號已刪除或 Email 未驗證而略過')
    })
})

describe('同一盒重複送：編號、作品名稱、限量', () => {
    it('依收到時間編號，各套件分開算', () => {
        const copies = numberKitGiftCopies([
            { id: 3, kitSlug: 'a', createdAt: '2026-01-03T00:00:00.000Z' },
            { id: 1, kitSlug: 'a', createdAt: '2026-01-01T00:00:00.000Z' },
            { id: 2, kitSlug: 'b', createdAt: '2026-01-02T00:00:00.000Z' },
            { id: 4, kitSlug: 'a', createdAt: '2026-01-03T00:00:00.000Z' },
        ])
        expect(copies.get(1)).toEqual({ copyNo: 1, copies: 3 })
        expect(copies.get(3)).toEqual({ copyNo: 2, copies: 3 })
        expect(copies.get(4)).toEqual({ copyNo: 3, copies: 3 })
        expect(copies.get(2)).toEqual({ copyNo: 1, copies: 1 })
    })
    it('我的禮物依套件分組：組依第一次出現排序，組內維持原順序', () => {
        const gifts = [{ id: 5, kit: { slug: 'b' } }, { id: 4, kit: { slug: 'a' } }, { id: 3, kit: { slug: 'b' } }, { id: 1, kit: { slug: 'a' } }]
        expect(groupKitGifts(gifts).map(group => [group.slug, group.gifts.map(gift => gift.id)])).toEqual([['b', [5, 3]], ['a', [4, 1]]])
        expect(groupKitGifts([])).toEqual([])
    })
    it('稱呼：有取名用名稱，好幾份時用第幾盒，只有一份不標', () => {
        expect(getKitGiftCopyLabel({ title: '紅色版', copyNo: 1, copies: 1 })).toBe('紅色版')
        expect(getKitGiftCopyLabel({ title: '', copyNo: 2, copies: 3 })).toBe('第 2 盒')
        expect(getKitGiftCopyLabel({ title: '', copyNo: 1, copies: 1 })).toBe('')
    })
    it('作品名稱：去空白、可清空、限長度與字元', () => {
        expect(parseKitGiftTitle('  紅色版 ')).toEqual({ data: '紅色版' })
        expect(parseKitGiftTitle('')).toEqual({ data: '' })
        expect(parseKitGiftTitle(undefined)).toEqual({ data: '' })
        expect(parseKitGiftTitle('字'.repeat(KIT_GIFT_TITLE_MAX_LENGTH)).data).toBe('字'.repeat(KIT_GIFT_TITLE_MAX_LENGTH))
        expect(parseKitGiftTitle('字'.repeat(KIT_GIFT_TITLE_MAX_LENGTH + 1)).error).toBeTruthy()
        expect(parseKitGiftTitle('a').error).toBeTruthy()
        expect(parseKitGiftTitle(12).error).toBeTruthy()
    })
    it('限量：剩餘盒數與輸入檢查', () => {
        expect(getKitStockRemaining(null, 99)).toBeNull()
        expect(getKitStockRemaining(10, 3)).toBe(7)
        expect(getKitStockRemaining(5, 8)).toBe(0)
        // 站長畫面：待付款的數位套件訂單保留的份數也算已用
        expect(getAdminKitUsed({ gifts: [1, 2], reserved: 3 })).toBe(5)
        expect(getAdminKitRemaining({ stockLimit: 10, gifts: [1, 2], reserved: 3 })).toBe(5)
        expect(getAdminKitRemaining({ stockLimit: null, gifts: [1], reserved: 1 })).toBeNull()
        expect(parseKitStockLimit('')).toEqual({ data: null })
        expect(parseKitStockLimit(null)).toEqual({ data: null })
        expect(parseKitStockLimit('20')).toEqual({ data: 20 })
        expect(parseKitStockLimit(0).error).toBeTruthy()
        expect(parseKitStockLimit(1.5).error).toBeTruthy()
        expect(parseKitStockLimit(KIT_STOCK_LIMIT_MAX + 1).error).toBeTruthy()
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

describe('分色上色', () => {
    const red = { color: 'red', finish: 'gloss' as const }
    const blue = { color: 'blue', finish: 'matte' as const }
    it('塗裝區的 key 與實際顏色：一區沒自己塗就沿用整個零件', () => {
        expect(kitPaintKey('head', 'face')).toBe('head/face')
        expect(kitPaintKey('head', null)).toBe('head')
        expect(getKitPaint({ head: red }, 'head', 'face')).toEqual(red)
        expect(getKitPaint({ 'head': red, 'head/face': blue }, 'head', 'face')).toEqual(blue)
        expect(getKitPaint({ 'head/face': blue }, 'head', 'hat')).toBeNull()
    })
    it('塗裝區色票：有塗用塗料色，沒塗用板件塑膠色', () => {
        const head = testKit.parts.find(part => part.id === 'head')!
        expect(getKitZoneHex(testKit, {}, head, 'face')).toBe('#ffffff')
        expect(getKitZoneHex(testKit, { head: red }, head, 'face')).toBe('#ff0000')
        expect(getKitZoneHex(testKit, { 'head': red, 'head/hat': blue }, head, 'hat')).toBe('#0000ff')
    })
    it('套用上一個顏色：沒有上一個或跟目前一樣時不顯示', () => {
        expect(canReuseKitPaint(red, null)).toBe(false)
        expect(canReuseKitPaint(red, red)).toBe(false)
        expect(canReuseKitPaint(null, red)).toBe(true)
        expect(canReuseKitPaint(blue, red)).toBe(true)
        expect(canReuseKitPaint({ color: 'red', finish: 'matte' }, red)).toBe(true)
    })
    it('整個零件換色會清掉各區自己的顏色，只塗一區不影響其他區', () => {
        expect(applyKitPaint({ 'head/face': blue, 'body': blue }, 'head', null, red)).toEqual({ head: red, body: blue })
        expect(applyKitPaint({ head: red }, 'head', 'hat', blue)).toEqual({ 'head': red, 'head/hat': blue })
        expect(applyKitPaint({ 'head': red, 'head/hat': blue }, 'head', 'hat', null)).toEqual({ head: red })
    })
})

describe('擺姿勢與階段', () => {
    it('有可動關節才有擺姿勢階段', () => {
        expect(getKitJointParts(testKit).map(item => item.id)).toEqual(['arm'])
        expect(getKitStages(testKit)).toEqual(['build', 'paint', 'decal', 'pose', 'done'])
        const noJoint = { ...testKit, parts: testKit.parts.map(({ joint: _, ...rest }) => rest) }
        expect(getKitStages(noJoint)).toEqual(['build', 'paint', 'decal', 'done'])
    })
})

describe('下一步引導', () => {
    it('照說明書目前步驟，剪下的零件優先去裝', () => {
        expect(getKitNextAction(testKit, progress())).toEqual({ kind: 'cut', partId: 'body', remainingGates: 2 })
        expect(getKitNextAction(testKit, progress({ cutGates: ['body:0'] }))).toEqual({ kind: 'cut', partId: 'body', remainingGates: 1 })
        expect(getKitNextAction(testKit, progress({ cutGates: ['stand:0'] }))).toEqual({ kind: 'attach', partId: 'stand' })
        expect(getKitNextAction(testKit, progress({ cutGates: ALL_TEST_GATES, assembled: ['body', 'stand'] }))).toEqual({ kind: 'attach', partId: 'head' })
    })
    it('上一層沒裝的不會被引導，其他步驟剪下的零件也不搶在目前步驟前面', () => {
        expect(getKitNextAction(testKit, progress({ cutGates: ['head:0'] }))).toEqual({ kind: 'cut', partId: 'body', remainingGates: 2 })
        expect(getKitNextAction(testKit, progress({ cutGates: ALL_TEST_GATES, assembled: ['body'] }))).toEqual({ kind: 'attach', partId: 'stand' })
    })
    it('不照順序先裝了後面步驟的零件，引導仍回到還沒做完的步驟', () => {
        expect(getKitNextAction(testKit, progress({ cutGates: ALL_TEST_GATES, assembled: ['body', 'head', 'arm'] }))).toEqual({ kind: 'attach', partId: 'stand' })
    })
    it('全部裝完是 done，引導文字帶零件編號與名稱', () => {
        expect(getKitNextAction(testKit, progress({ cutGates: ALL_TEST_GATES, assembled: ['body', 'head', 'arm', 'stand'] }))).toEqual({ kind: 'done' })
        expect(describeKitNextAction(testKit, { kind: 'cut', partId: 'body', remainingGates: 2 })).toContain('A1「身體」')
        expect(describeKitNextAction(testKit, { kind: 'cut', partId: 'body', remainingGates: 2 })).toContain('還剩 2 個')
        expect(describeKitNextAction(testKit, { kind: 'attach', partId: 'head' })).toContain('點模型上發光的位置')
        expect(describeKitNextAction(testKit, { kind: 'done' })).toContain('上色')
        expect(describeKitNextAction(testKit, { kind: 'cut', partId: 'body', remainingGates: 2 }, true)).toBe('剪 A1 身體・湯口剩 2')
        expect(describeKitNextAction(testKit, { kind: 'attach', partId: 'head' }, true)).toMatch(/^點發光處裝上 A\d .+$/)
        expect(describeKitNextAction(testKit, { kind: 'done' }, true)).toContain('上色')
    })
})

describe('邊做邊教與下一階段', () => {
    const empty = { cutGates: [], assembled: [], paints: {}, decals: [], poses: {} }
    const base = { stage: 'build' as const, view: 'runner' as const, next: { kind: 'cut' as const, partId: 'body', remainingGates: 1 }, progress: empty, selectedPart: null, pendingDecal: null, hasJoints: false, learned: [] }

    it('組裝：還沒剪過在板件教剪湯口，還沒裝過在模型教裝上，換到別的畫面不顯示', () => {
        expect(getKitCoachTipId(base)).toBe('cut')
        expect(getKitCoachTipId({ ...base, view: 'model' })).toBeNull()
        expect(getKitCoachTipId({ ...base, progress: { ...empty, cutGates: ['body:0'] }, view: 'model', next: { kind: 'attach', partId: 'body' } })).toBe('attach')
        expect(getKitCoachTipId({ ...base, progress: { ...empty, cutGates: ['body:0'] }, next: { kind: 'attach', partId: 'body' } })).toBeNull()
    })

    it('做過或按過知道了就不再出現', () => {
        expect(getKitCoachTipId({ ...base, learned: ['cut'] })).toBeNull()
    })

    it('上色、水貼、擺姿勢依選取狀態換提示，做過一次就不顯示', () => {
        const built = { ...empty, assembled: ['body', 'arm'] }
        const paint = { ...base, stage: 'paint' as const, progress: built }
        expect(getKitCoachTipId(paint)).toBe('paint-select')
        expect(getKitCoachTipId({ ...paint, selectedPart: 'body' })).toBe('paint-color')
        expect(getKitCoachTipId({ ...paint, progress: { ...built, paints: { body: { color: 'red', finish: 'matte' } } } })).toBeNull()
        const decal = { ...base, stage: 'decal' as const, progress: built }
        expect(getKitCoachTipId(decal)).toBe('decal-pick')
        expect(getKitCoachTipId({ ...decal, pendingDecal: 'star' })).toBe('decal-place')
        expect(getKitCoachTipId({ ...base, stage: 'pose', progress: built, hasJoints: true })).toBe('pose')
        expect(getKitCoachTipId({ ...base, stage: 'pose', progress: built, hasJoints: false })).toBeNull()
        expect(getKitCoachTipId({ ...base, stage: 'paint', progress: empty })).toBeNull()
    })

    it('下一階段：有可動關節時水貼之後去擺姿勢，沒有就直接完成', () => {
        expect(getKitNextStage(testKit, 'decal')).toEqual({ stage: 'pose', label: '去擺姿勢' })
        expect(getKitNextStage(testKit, 'pose')).toEqual({ stage: 'done', label: '完成，去拍照' })
        const noJoint = { ...testKit, parts: testKit.parts.map(({ joint: _joint, ...part }) => part) }
        expect(getKitNextStage(noJoint, 'decal')).toEqual({ stage: 'done', label: '完成作品' })
        //套件沒有這個階段（沒有可動關節卻停在擺姿勢）不會錯回組裝
        expect(getKitNextStage(noJoint, 'pose')).toBeNull()
        expect(getKitNextStage(testKit, 'done')).toBeNull()
    })
})
