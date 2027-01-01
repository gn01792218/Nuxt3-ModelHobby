import type {
    DigitalKit, DigitalKitSummary, KitFinish, KitGate, KitGrantResult, KitMode, KitPaint, KitPart, KitPlacedDecal, KitProgress, KitRunner, KitStage, KitVec2, KitVec3, MyKitGift,
} from '~/types/digitalKit'
import { KIT_FINISHES, KIT_MODES, KIT_STAGES } from '~/types/digitalKit'
import { COUPON_GRANT_EMAILS_MAX } from './coupon'
import type { InputResult } from './modelInput'

// 數位組裝套件的共用規則（前端工作台與 server 檢查進度共用）；規則見 docs/digital-kit.md

export const KIT_GIFT_MESSAGE_MAX_LENGTH = 200
// 一次送禮的人數上限：跟發券相同，會員管理的勾選上限共用
export const KIT_GRANT_MAX = COUPON_GRANT_EMAILS_MAX
export const KIT_DECALS_MAX = 40
// 進度裡座標的合理範圍（套件單位），超出代表資料被竄改
const KIT_COORD_LIMIT = 50

export const KIT_MODE_LABELS: Record<KitMode, string> = { free: '自由模式', manual: '說明書模式' }
export const KIT_STAGE_LABELS: Record<KitStage, string> = { build: '剪下與組裝', paint: '上色', decal: '水貼', pose: '擺姿勢', done: '完成' }
export const KIT_FINISH_LABELS: Record<KitFinish, string> = { matte: '消光', gloss: '亮面', metal: '金屬' }

export function toKitSummary(kit: DigitalKit): DigitalKitSummary {
    return { slug: kit.slug, title: kit.title, summary: kit.summary, difficulty: kit.difficulty, partCount: kit.parts.length }
}

// 產品封繪的靜態圖檔（npm run kit:box-art 產生，放在 public/kits/box-art/），只有圖片、不含套件內容，公開頁面也能用
export function getKitBoxArtUrl(slug: string): string {
    return `/kits/box-art/${encodeURIComponent(slug)}.webp`
}
// 通知信用的封繪小圖（JPG，跟網頁用的一起由 npm run kit:box-art 產生）
export function getKitBoxArtMailUrl(slug: string): string {
    return `/kits/box-art/${encodeURIComponent(slug)}.jpg`
}

export function createInitialKitProgress(): KitProgress {
    return { mode: null, stage: 'build', cutGates: [], sanded: [], assembled: [], paints: {}, decals: [], poses: {} }
}

// 上色的 key：整個零件是零件 id，只塗一區是「零件 id/塗裝區 id」
export function kitPaintKey(partId: string, zoneId?: string | null): string {
    return zoneId ? `${partId}/${zoneId}` : partId
}

// 零件某一區實際的塗裝：這一區自己塗過就用這一區的，否則用整個零件的；都沒塗回傳 null（塑膠原色）
export function getKitPaint(paints: Record<string, KitPaint>, partId: string, zoneId?: string | null): KitPaint | null {
    return (zoneId ? paints[kitPaintKey(partId, zoneId)] : undefined) ?? paints[partId] ?? null
}

// 塗裝區顯示的顏色（色票顯示用）：有塗就是塗料色，沒塗就是零件板件的塑膠色
export function getKitZoneHex(kit: DigitalKit, paints: Record<string, KitPaint>, part: KitPart, zoneId: string | null): string | undefined {
    const paint = getKitPaint(paints, part.id, zoneId)
    return paint ? kit.palette.find(color => color.id === paint.color)?.hex : kit.runners.find(runner => runner.id === part.runner)?.color
}

// 「套用上一個顏色」要不要顯示：有上一個顏色，且跟目前選到範圍的塗裝（顏色或質感）不同
export function canReuseKitPaint(current: KitPaint | null, last: KitPaint | null): last is KitPaint {
    return !!last && (current?.color !== last.color || current?.finish !== last.finish)
}

// 上色後的新 paints：整個零件換色時清掉各區自己的顏色（paint 為 null 是還原塑膠原色）
export function applyKitPaint(paints: Record<string, KitPaint>, partId: string, zoneId: string | null, paint: KitPaint | null): Record<string, KitPaint> {
    const next = { ...paints }
    if (!zoneId) {
        for (const key of Object.keys(next)) if (key.startsWith(`${partId}/`)) delete next[key]
    }
    const key = kitPaintKey(partId, zoneId)
    if (paint) next[key] = paint
    else delete next[key]
    return next
}

// 有可動關節的零件（擺姿勢階段用）
export function getKitJointParts(kit: DigitalKit): KitPart[] {
    return kit.parts.filter(part => part.joint)
}

// 這個套件要顯示哪些階段：沒有可動關節就不出現擺姿勢
export function getKitStages(kit: DigitalKit): KitStage[] {
    return KIT_STAGES.filter(stage => stage !== 'pose' || getKitJointParts(kit).length > 0)
}

// 組裝階段下一步要做什麼（畫面上方的引導文字與要標亮的零件）：
// 說明書模式找目前步驟還沒裝的零件，自由模式找第一個上一層已裝好、自己還沒裝的零件；還在板件上就是去剪，剪下了就是去裝
export type KitNextAction =
    | { kind: 'cut', partId: string, remainingGates: number }
    | { kind: 'attach', partId: string }
    | { kind: 'done' }
export function getKitNextAction(kit: DigitalKit, progress: Pick<KitProgress, 'mode' | 'cutGates' | 'assembled'>): KitNextAction {
    const done = new Set(progress.assembled)
    const stepIndex = progress.mode === 'manual' ? getCurrentKitStep(kit, progress.assembled) : -1
    const candidates = stepIndex >= 0
        ? kit.parts.filter(part => kit.steps[stepIndex]!.partIds.includes(part.id))
        : kit.parts
    const next = candidates.find(part => !done.has(part.id) && (!part.attach.parent || done.has(part.attach.parent)))
    if (!next) return { kind: 'done' }
    const cut = new Set(progress.cutGates)
    //同一步裡已經剪下、可以直接裝的零件優先
    const ready = candidates.find(part => !done.has(part.id) && (!part.attach.parent || done.has(part.attach.parent)) && isPartFree(part, cut))
    if (ready) return { kind: 'attach', partId: ready.id }
    return { kind: 'cut', partId: next.id, remainingGates: next.gates.filter((_, index) => !cut.has(gateKey(next.id, index))).length }
}

// 引導文字：告訴使用者現在要做的動作（零件名稱用「編號 名稱」）；short 是手機版提示列用的精簡版（手機一行約 12 個字，零件名稱較長也盡量不換行）
export function describeKitNextAction(kit: DigitalKit, action: KitNextAction, short = false): string {
    if (action.kind === 'done') return short ? '組裝完成！去上色吧' : '組裝完成！按上方的「上色」幫作品塗裝'
    const part = kit.parts.find(item => item.id === action.partId)
    if (short) {
        const name = part ? `${part.code} ${part.name}` : '零件'
        return action.kind === 'cut' ? `剪 ${name}・湯口剩 ${action.remainingGates}` : `點發光處裝上 ${name}`
    }
    const label = part ? `${part.code}「${part.name}」` : '零件'
    if (action.kind === 'cut') return `在板件上點 ${label} 旁的湯口（細條）剪下來，還剩 ${action.remainingGates} 個`
    return `點模型上發光的位置裝上 ${label}，或把下方零件列的零件拖上去`
}

export function gateKey(partId: string, index: number): string {
    return `${partId}:${index}`
}

// 零件的湯口全部剪斷才算從板件上取下
export function isPartFree(part: KitPart, cutGates: ReadonlySet<string> | string[]): boolean {
    const cut = cutGates instanceof Set ? cutGates : new Set(cutGates)
    return part.gates.every((_, index) => cut.has(gateKey(part.id, index)))
}

export type KitPartStatus = 'runner' | 'free' | 'assembled'
export function getKitPartStatus(part: KitPart, progress: Pick<KitProgress, 'cutGates' | 'assembled'>): KitPartStatus {
    if (progress.assembled.includes(part.id)) return 'assembled'
    return isPartFree(part, progress.cutGates) ? 'free' : 'runner'
}

// 說明書模式目前的步驟：第一個還有零件沒裝上的步驟；全部裝完回傳 -1
export function getCurrentKitStep(kit: DigitalKit, assembled: string[]): number {
    const done = new Set(assembled)
    return kit.steps.findIndex(step => step.partIds.some(id => !done.has(id)))
}

export function isKitComplete(kit: DigitalKit, assembled: string[]): boolean {
    const done = new Set(assembled)
    return kit.parts.every(part => done.has(part.id))
}

// 零件現在不能組裝的原因（給使用者看）；可以組裝時回傳 null
export function getKitAttachBlocker(kit: DigitalKit, progress: Pick<KitProgress, 'cutGates' | 'assembled' | 'mode'>, partId: string): string | null {
    const part = kit.parts.find(item => item.id === partId)
    if (!part) return '找不到這個零件'
    if (progress.assembled.includes(part.id)) return '已經裝上了'
    if (!isPartFree(part, progress.cutGates)) return `要先把湯口全部剪斷，從板件上取下 ${part.code}`
    if (part.attach.parent && !progress.assembled.includes(part.attach.parent)) {
        const parent = kit.parts.find(item => item.id === part.attach.parent)
        return `要先裝上「${parent?.name ?? '前一個零件'}」`
    }
    if (progress.mode === 'manual') {
        const stepIndex = getCurrentKitStep(kit, progress.assembled)
        const step = kit.steps[stepIndex]
        if (step && !step.partIds.includes(part.id)) return `說明書模式要照步驟來：現在是步驟 ${stepIndex + 1}「${step.title}」`
    }
    return null
}

export interface KitProgressSummary {
    cutParts: number
    sandedParts: number
    assembledParts: number
    totalParts: number
    percent: number
}
// 完成度只算剪下與組裝（各佔一半），打磨是選做不列入
export function summarizeKitProgress(kit: DigitalKit, progress: Pick<KitProgress, 'cutGates' | 'assembled'> & Partial<Pick<KitProgress, 'sanded'>>): KitProgressSummary {
    const totalParts = kit.parts.length
    const cutParts = kit.parts.filter(part => isPartFree(part, progress.cutGates)).length
    const assembledParts = kit.parts.filter(part => progress.assembled.includes(part.id)).length
    const sandedParts = kit.parts.filter(part => progress.sanded?.includes(part.id)).length
    const percent = totalParts ? Math.round(((cutParts + assembledParts) / (totalParts * 2)) * 100) : 0
    return { cutParts, sandedParts, assembledParts, totalParts, percent }
}

// 湯口在板件上的線段（板件座標，以板件中心為原點）：從零件邊緣往指定方向延伸到最近的料架或外框
export function computeKitGateSegment(runner: KitRunner, part: KitPart, gate: KitGate): { from: KitVec2, to: KitVec2 } {
    const from: KitVec2 = [part.runnerPosition[0] + gate.at[0], part.runnerPosition[1] + gate.at[1]]
    const [halfW, halfH] = [runner.size[0] / 2, runner.size[1] / 2]
    const vertical = [-halfW, halfW, ...runner.bars.filter(bar => bar.axis === 'v').map(bar => bar.at)]
    const horizontal = [-halfH, halfH, ...runner.bars.filter(bar => bar.axis === 'h').map(bar => bar.at)]
    const nearest = (values: number[], start: number, forward: boolean) => {
        const candidates = values.filter(value => forward ? value > start : value < start)
        if (!candidates.length) return start
        return forward ? Math.min(...candidates) : Math.max(...candidates)
    }
    switch (gate.dir) {
        case 'left': return { from, to: [nearest(vertical, from[0], false), from[1]] }
        case 'right': return { from, to: [nearest(vertical, from[0], true), from[1]] }
        case 'up': return { from, to: [from[0], nearest(horizontal, from[1], true)] }
        case 'down': return { from, to: [from[0], nearest(horizontal, from[1], false)] }
    }
}

// 送禮的祝福：純文字、限長度，去掉換行以外的控制字元
export function parseKitGiftMessage(raw: unknown): InputResult<string> {
    if (raw === undefined || raw === null) return { data: '' }
    if (typeof raw !== 'string') return { error: '祝福格式不正確' }
    // eslint-disable-next-line no-control-regex
    const text = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
    if (text.length > KIT_GIFT_MESSAGE_MAX_LENGTH) return { error: `祝福最多 ${KIT_GIFT_MESSAGE_MAX_LENGTH} 個字` }
    return { data: text }
}

// 自動存檔的結果：成功帶資料，失敗帶 HTTP 狀態碼（網路錯誤是 null）
export type KitSaveResult<T> = { data: T } | { failedStatus: number | null }

// 存檔失敗要不要稍後重試：網路錯誤、伺服器錯誤、逾時與頻率限制會重試；其他 4xx（禮物被收回、登入過期、進度格式錯誤）重試也不會成功
export function isKitSaveRetryable(status: number | null): boolean {
    return status === null || status >= 500 || status === 408 || status === 429
}

// 停止自動存檔時告訴收禮者原因
export function getKitSaveStoppedText(status: number | null): string {
    if (status === 404) return '這份禮物已被收回，進度無法儲存'
    if (status === 401) return '登入已過期，請重新登入後再繼續'
    return '進度無法儲存，請重新整理頁面'
}

// 禮物狀態：已完成、製作中（拆開過）、未拆封；收禮者與站長的列表共用
export type KitGiftStatus = 'completed' | 'building' | 'unopened'
export const KIT_GIFT_STATUS_LABELS: Record<KitGiftStatus, string> = { completed: '已完成', building: '製作中', unopened: '未拆封' }
export function getKitGiftStatus(gift: { openedAt: string | null, completedAt: string | null }): KitGiftStatus {
    return gift.completedAt ? 'completed' : gift.openedAt ? 'building' : 'unopened'
}

class ProgressError extends Error {}
const fail = (message = '組裝進度格式不正確'): never => { throw new ProgressError(message) }

function readStringArray(raw: unknown, max: number): string[] {
    if (!Array.isArray(raw) || raw.length > max) fail()
    return (raw as unknown[]).map(item => typeof item === 'string' ? item : fail())
}
function readNumber(raw: unknown, min: number, max: number): number {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) fail()
    return Math.min(max, Math.max(min, raw as number))
}
function readVec3(raw: unknown): KitVec3 {
    if (!Array.isArray(raw) || raw.length !== 3) fail()
    return (raw as unknown[]).map(value => readNumber(value, -KIT_COORD_LIMIT, KIT_COORD_LIMIT)) as KitVec3
}

// 檢查並整理使用者送來的組裝進度：只接受這盒套件有的零件、湯口、顏色與水貼；
// 互相矛盾的內容依實際規則修正（沒剪下的零件不算組裝、上面的零件跟著拿掉），不信任前端的判斷
export function parseKitProgress(raw: unknown, kit: DigitalKit): InputResult<KitProgress> {
    try {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail()
        const source = raw as Record<string, unknown>
        const mode = source.mode === null || source.mode === undefined ? null : KIT_MODES.includes(source.mode as KitMode) ? source.mode as KitMode : fail()
        //舊進度的「剪零件」階段已併進組裝
        const stage = source.stage === 'cut' ? 'build' : KIT_STAGES.includes(source.stage as KitStage) ? source.stage as KitStage : fail()

        const partIds = new Set(kit.parts.map(part => part.id))
        const validGates = new Set(kit.parts.flatMap(part => part.gates.map((_, index) => gateKey(part.id, index))))
        const cutGates = [...new Set(readStringArray(source.cutGates, validGates.size + 10))].filter(key => validGates.has(key))
        const cutSet = new Set(cutGates)
        //湯口痕只有取下的零件才能打磨；舊進度沒有這個欄位時當成都沒打磨
        const sandedRequest = source.sanded === undefined ? [] : readStringArray(source.sanded, kit.parts.length + 10)
        const sanded = kit.parts.filter(part => sandedRequest.includes(part.id) && isPartFree(part, cutSet)).map(part => part.id)

        //依零件順序重新排出組裝清單：要剪下、上一層零件已裝上才算數
        const requested = new Set(readStringArray(source.assembled, kit.parts.length + 10).filter(id => partIds.has(id)))
        const assembled: string[] = []
        let changed = true
        while (changed) {
            changed = false
            for (const part of kit.parts) {
                if (assembled.includes(part.id) || !requested.has(part.id) || !isPartFree(part, cutSet)) continue
                if (part.attach.parent && !assembled.includes(part.attach.parent)) continue
                assembled.push(part.id)
                changed = true
            }
        }

        const paletteIds = new Set(kit.palette.map(color => color.id))
        //上色的 key：零件 id，或「零件 id/這個零件有的塗裝區 id」
        const paintKeys = new Set(kit.parts.flatMap(part => [part.id, ...(part.zones ?? []).map(zone => kitPaintKey(part.id, zone.id))]))
        const paints: Record<string, KitPaint> = {}
        if (source.paints !== undefined) {
            if (!source.paints || typeof source.paints !== 'object' || Array.isArray(source.paints)) fail()
            const entries = Object.entries(source.paints as Record<string, unknown>)
            if (entries.length > paintKeys.size + 10) fail()
            for (const [partId, value] of entries) {
                if (!paintKeys.has(partId) || !value || typeof value !== 'object') continue
                const { color, finish } = value as Record<string, unknown>
                if (typeof color !== 'string' || !paletteIds.has(color)) continue
                paints[partId] = { color, finish: KIT_FINISHES.includes(finish as KitFinish) ? finish as KitFinish : 'matte' }
            }
        }

        const decalIds = new Set(kit.decals.map(decal => decal.id))
        if (source.decals !== undefined && (!Array.isArray(source.decals) || source.decals.length > KIT_DECALS_MAX)) fail(`水貼最多貼 ${KIT_DECALS_MAX} 張`)
        const uids = new Set<string>()
        const decals: KitPlacedDecal[] = []
        for (const item of (source.decals as unknown[] | undefined) ?? []) {
            if (!item || typeof item !== 'object') fail()
            const decal = item as Record<string, unknown>
            const uid = typeof decal.uid === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(decal.uid) ? decal.uid : fail()
            if (uids.has(uid)) continue
            const part = kit.parts.find(entry => entry.id === decal.partId)
            //水貼只能貼在已組裝的零件上
            if (typeof decal.decalId !== 'string' || !decalIds.has(decal.decalId) || !part || !assembled.includes(part.id)) continue
            const piece = typeof decal.piece === 'number' && Number.isInteger(decal.piece) && decal.piece >= 0 && decal.piece < part.pieces.length ? decal.piece : fail()
            uids.add(uid)
            decals.push({
                uid,
                decalId: decal.decalId,
                partId: part.id,
                piece,
                position: readVec3(decal.position),
                normal: readVec3(decal.normal),
                size: readNumber(decal.size, kit.decalSize.min, kit.decalSize.max),
                angle: readNumber(decal.angle, -180, 180),
            })
        }

        //擺姿勢：只收有關節的零件，角度夾在關節範圍內，0 不存
        const poses: Record<string, number> = {}
        if (source.poses !== undefined) {
            if (!source.poses || typeof source.poses !== 'object' || Array.isArray(source.poses)) fail()
            const entries = Object.entries(source.poses as Record<string, unknown>)
            if (entries.length > kit.parts.length + 10) fail()
            for (const [partId, value] of entries) {
                const joint = kit.parts.find(part => part.id === partId)?.joint
                if (!joint || typeof value !== 'number' || !Number.isFinite(value)) continue
                const angle = Math.round(Math.min(joint.max, Math.max(joint.min, value)) * 10) / 10
                if (angle !== 0) poses[partId] = angle
            }
        }

        return { data: { mode, stage, cutGates, sanded, assembled, paints, decals, poses } }
    } catch (error) {
        if (error instanceof ProgressError) return { error: error.message }
        throw error
    }
}

// 新的水貼識別碼（只用來在同一份進度裡區分，不需要密碼學等級的亂數）
export function createKitDecalUid(existing: { uid: string }[]): string {
    const used = new Set(existing.map(decal => decal.uid))
    let uid = ''
    do {
        uid = `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
    } while (used.has(uid))
    return uid
}

// 進度的純資料複本（交給 Three.js 或送出前用；Vue 的響應式物件不能直接 structuredClone）
export function cloneKitProgress(progress: KitProgress): KitProgress {
    return JSON.parse(JSON.stringify(progress)) as KitProgress
}

// 送禮完成的提示
export function formatKitGrantResult(result: KitGrantResult): string {
    const parts = [`已送給 ${result.granted} 位會員`]
    if (result.unavailableUsers) parts.push(`${result.unavailableUsers} 位因帳號已刪除或 Email 未驗證而略過`)
    return parts.join('，')
}

// 作品名稱：收禮者幫同一盒的不同份取名（例如「紅色版」），純文字、限長度
export const KIT_GIFT_TITLE_MAX_LENGTH = 20
export function parseKitGiftTitle(raw: unknown): InputResult<string> {
    if (raw === undefined || raw === null) return { data: '' }
    if (typeof raw !== 'string') return { error: '作品名稱格式不正確' }
    const text = raw.trim()
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001F\u007F]/.test(text)) return { error: '作品名稱含有不允許的字元' }
    if (Array.from(text).length > KIT_GIFT_TITLE_MAX_LENGTH) return { error: `作品名稱最多 ${KIT_GIFT_TITLE_MAX_LENGTH} 字` }
    return { data: text }
}

// 同一盒有好幾份時的稱呼：有取名用名稱，沒取用「第 N 盒」；只有一份時不用另外標
export function getKitGiftCopyLabel(gift: Pick<MyKitGift, 'title' | 'copyNo' | 'copies'>): string {
    if (gift.title) return gift.title
    return gift.copies > 1 ? `第 ${gift.copyNo} 盒` : ''
}

// 依收到順序幫同一位會員的禮物編號：回傳禮物 id → 這盒的第幾份與總份數
export function numberKitGiftCopies(gifts: { id: number, kitSlug: string, createdAt: Date | string }[]): Map<number, { copyNo: number, copies: number }> {
    const sorted = [...gifts].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id)
    const counts = new Map<string, number>()
    for (const gift of sorted) counts.set(gift.kitSlug, (counts.get(gift.kitSlug) ?? 0) + 1)
    const seen = new Map<string, number>()
    const result = new Map<number, { copyNo: number, copies: number }>()
    for (const gift of sorted) {
        const copyNo = (seen.get(gift.kitSlug) ?? 0) + 1
        seen.set(gift.kitSlug, copyNo)
        result.set(gift.id, { copyNo, copies: counts.get(gift.kitSlug)! })
    }
    return result
}

// 我的禮物清單依套件分組：組的順序跟著清單裡第一次出現的位置（清單新的在前，最近收到的套件排前面），組內維持原順序
export function groupKitGifts<T extends { kit: { slug: string } }>(gifts: T[]): { slug: string, gifts: T[] }[] {
    const groups = new Map<string, T[]>()
    for (const gift of gifts) {
        const list = groups.get(gift.kit.slug)
        if (list) list.push(gift)
        else groups.set(gift.kit.slug, [gift])
    }
    return [...groups].map(([slug, list]) => ({ slug, gifts: list }))
}

// 限量：還能送幾盒（null 是不限量）
export const KIT_STOCK_LIMIT_MAX = 100000
export function getKitStockRemaining(stockLimit: number | null, given: number): number | null {
    return stockLimit === null ? null : Math.max(0, stockLimit - given)
}
// 站長畫面的已用份數與剩下幾盒：已送出的禮物加上尚未確認付款的數位套件訂單佔住的份數
export function getAdminKitUsed(kit: { gifts: unknown[], reserved: number }): number {
    return kit.gifts.length + kit.reserved
}
export function getAdminKitRemaining(kit: { stockLimit: number | null, gifts: unknown[], reserved: number }): number | null {
    return getKitStockRemaining(kit.stockLimit, getAdminKitUsed(kit))
}
export function parseKitStockLimit(raw: unknown): InputResult<number | null> {
    if (raw === null || raw === undefined || raw === '') return { data: null }
    const value = Number(raw)
    if (!Number.isInteger(value) || value < 1 || value > KIT_STOCK_LIMIT_MAX) return { error: `限量要是 1～${KIT_STOCK_LIMIT_MAX} 的整數，不限量請留空` }
    return { data: value }
}

// ---------- 邊做邊教：每個動作第一次出現時，在要操作的位置旁邊跳出提示泡泡 ----------
// anchor：scene 是 3D 畫面上方（要點模型或板件的動作），strip 是底部工具列上方（要點零件列、色盤、水貼紙的動作）
export const KIT_COACH_TIPS = {
    cut: { anchor: 'scene', text: '點閃爍的黃色細條（湯口）就能剪斷，湯口全部剪斷，零件就會取下' },
    attach: { anchor: 'strip', text: '點模型上發光的位置就能裝上，也可以按住下面的零件往上拖' },
    'paint-select': { anchor: 'scene', text: '點模型上想上色的零件，會直接選到點到的那一區' },
    'paint-color': { anchor: 'strip', text: '選一個顏色就塗上了，還可以換消光、亮面、金屬質感' },
    'decal-pick': { anchor: 'strip', text: '從水貼紙選一張喜歡的' },
    'decal-place': { anchor: 'scene', text: '點模型表面，把水貼貼上去' },
    pose: { anchor: 'scene', text: '按住頭、手臂這些可動的零件，左右或上下拖曳擺姿勢' },
} as const satisfies Record<string, { anchor: 'scene' | 'strip', text: string }>
export type KitCoachTipId = keyof typeof KIT_COACH_TIPS

export interface KitCoachState {
    stage: KitStage
    view: 'runner' | 'model'
    next: KitNextAction
    progress: Pick<KitProgress, 'cutGates' | 'assembled' | 'paints' | 'decals' | 'poses'>
    selectedPart: string | null
    pendingDecal: string | null
    hasJoints: boolean // 已裝上的零件裡有沒有可動關節
    learned: readonly string[] // 做過（或按過知道了）的提示，不再出現
}
// 現在要顯示哪個提示：只在還沒做過這個動作、而且使用者正停在那個動作的畫面時出現
export function getKitCoachTipId(state: KitCoachState): KitCoachTipId | null {
    const { stage, view, next, progress } = state
    const pick = (id: KitCoachTipId) => state.learned.includes(id) ? null : id
    if (stage === 'build') {
        if (next.kind === 'cut' && view === 'runner' && !progress.cutGates.length) return pick('cut')
        if (next.kind === 'attach' && view === 'model' && !progress.assembled.length) return pick('attach')
        return null
    }
    if (!progress.assembled.length) return null
    if (stage === 'paint' && !Object.keys(progress.paints).length) return pick(state.selectedPart ? 'paint-color' : 'paint-select')
    if (stage === 'decal' && !progress.decals.length) return pick(state.pendingDecal ? 'decal-place' : 'decal-pick')
    if (stage === 'pose' && state.hasJoints && !Object.keys(progress.poses).length) return pick('pose')
    return null
}

// 下一個階段與按鈕文字（依套件的階段：沒有可動關節時水貼之後直接完成）
const KIT_NEXT_STAGE_LABELS: Record<KitStage, string> = { build: '去上色', paint: '去貼水貼', decal: '去擺姿勢', pose: '完成，去拍照', done: '' }
export function getKitNextStage(kit: DigitalKit, stage: KitStage): { stage: KitStage, label: string } | null {
    const stages = getKitStages(kit)
    const index = stages.indexOf(stage)
    //套件沒有這個階段（例如沒有可動關節的擺姿勢）就沒有下一階段
    const next = index < 0 ? undefined : stages[index + 1]
    if (!next) return null
    return { stage: next, label: next === 'done' && stage === 'decal' ? '完成作品' : KIT_NEXT_STAGE_LABELS[stage] }
}
