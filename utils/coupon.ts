import { ModelStatus, ModelType } from "~/types/model"
import {
    CouponDiscountType, CouponDistribution,
    type CouponGrantResult, type CouponInput, type CouponLimits, type CouponRule, type CouponScope, type CouponSpendProgress, type CouponSummary, type MyCouponsResponse,
} from "~/types/coupon"
import type { InputResult } from "./modelInput"
import { LISTABLE_STATUSES, isListingPurchasable } from "./shopListing"
import { formatCoins, readCoinAmount } from "./coin"

// 優惠券共用邏輯：前端與 server 共用，計算與檢查一律以 server 為準；規則見 docs/coupon.md

export const COUPON_NAME_MAX_LENGTH = 30
export const COUPON_TITLE_MAX_LENGTH = 30
export const COUPON_DESCRIPTION_MAX_LENGTH = 200
export const COUPON_AMOUNT_MAX = 100_000
export const COUPON_LIMIT_MAX = 100_000
export const COUPON_SCOPE_MAX_ITEMS = 200
export const COUPON_GRANT_EMAILS_MAX = 50

// 發券完成的提示：發了幾位、幾位先前已發過、幾位因帳號已刪除或 Email 未驗證沒發（找不到的 Email 另外列在表單上）
export function formatGrantResultMessage(result: Pick<CouponGrantResult, 'granted' | 'skipped' | 'unavailableUsers'>): string {
    const parts = [`已發放給 ${result.granted} 位會員`]
    if (result.skipped) parts.push(`${result.skipped} 位先前已發放`)
    if (result.unavailableUsers) parts.push(`${result.unavailableUsers} 位因帳號已刪除或 Email 未驗證而略過`)
    return parts.join('，')
}
// 優惠碼：6～20 碼大寫英數字與連字號；至少 6 碼，搭配頻率限制避免被暴力猜中
export const COUPON_CODE_PATTERN = /^[A-Z0-9-]{6,20}$/

export const COUPON_DISTRIBUTION_OPTIONS = [
    { value: CouponDistribution.優惠碼, label: '公開優惠碼', hint: '買家在結帳時輸入代碼使用' },
    { value: CouponDistribution.會員專屬, label: '指定會員專屬', hint: '發給指定會員，只有他們的帳號能用' },
    { value: CouponDistribution.自動套用, label: '自動套用活動', hint: '符合條件時結帳頁自動列為可用' },
]
export const COUPON_DISCOUNT_TYPE_OPTIONS = [
    { value: CouponDiscountType.折抵金額, label: '折抵固定金額' },
    { value: CouponDiscountType.百分比折扣, label: '百分比折扣' },
    { value: CouponDiscountType.免運費, label: '免運費' },
    { value: CouponDiscountType.只送模幣, label: '只送模幣' },
]

// 只送模幣的券：不折價，優惠碼在優惠券頁輸入領取、會員專屬券發放時就入帳；結帳試算與前台宣傳都不列
export function isCoinOnlyCoupon(coupon: { discountType: CouponDiscountType | string }): boolean {
    return coupon.discountType === CouponDiscountType.只送模幣
}
// 適用範圍可選的商品狀態（只有可上架的購買紀錄狀態）
export const COUPON_STATUS_OPTIONS = LISTABLE_STATUSES.map(status => ({ value: status, label: ModelStatus[status] }))
export const COUPON_TYPE_OPTIONS = Object.values(ModelType) as string[]

export const EMPTY_COUPON_SCOPE: CouponScope = { listingIds: [], brands: [], types: [], scales: [], themes: [], statuses: [] }

// 用優惠券後訂單至少要付的金額：0 元訂單沒辦法走匯款流程（回報末五碼、確認入帳），一律留至少 1 元
export const COUPON_MIN_PAYABLE = 1

// 送出訂單就算使用；確認收款前取消（買家取消、賣家取消、逾期未付款）會退回，確認收款後退款不退還：結帳頁提示、確認視窗、我的優惠券與發券通知信共用這段文字
export const COUPON_REFUND_NOTICE = '送出訂單時優惠券即視為使用；賣家確認收款前取消訂單或逾期未付款，優惠券會退回可再使用；確認收款後才退款，優惠券不會退還。'

export function formatNtd(value: number): string {
    return `NT$ ${value.toLocaleString('en-US')}`
}

// 優惠碼：去頭尾空白、轉大寫；格式不符回傳 null
export function normalizeCouponCode(value: unknown): string | null {
    if (typeof value !== 'string') return null
    const code = value.trim().toUpperCase()
    return COUPON_CODE_PATTERN.test(code) ? code : null
}

export function getCouponDistributionLabel(distribution: CouponDistribution | string): string {
    return COUPON_DISTRIBUTION_OPTIONS.find(option => option.value === distribution)?.label ?? ''
}

// 計算折扣用的購物車明細：單價、數量、加購少收的金額與判斷適用範圍要用的商品欄位
export type CouponLine = {
    listingId: number
    unitPrice: number
    quantity: number
    addOnDiscount?: number //以加購價計算時比原價少收的金額（整列合計），見 utils/addOn.ts
    brand: string | null
    type: string | null
    scale: string | null
    theme: string | null
    status: number
}

// 算折扣明細要用的商品欄位（server 用 couponListingSelect 查詢）；purchaseInfo 要有 amount 才算得出剩餘可買數量
export type CouponListingRow = {
    id: number
    price: number
    status: number
    quantity: number
    reserved: number
    model: { brand: string | null, type: string | null, scale: string | null, theme: string | null }
    purchaseInfo: { status: number, amount: number }
}

export function toCouponLine(listing: CouponListingRow, quantity: number, addOnDiscount = 0): CouponLine {
    return {
        listingId: listing.id,
        unitPrice: listing.price,
        quantity,
        addOnDiscount,
        brand: listing.model.brand,
        type: listing.model.type,
        scale: listing.model.scale,
        theme: listing.model.theme,
        status: listing.purchaseInfo.status,
    }
}

// 結帳試算用：購物車裡目前買得到的商品轉成折扣明細，查不到或不能買的略過
export function getPurchasableCouponLines(items: { listingId: number, quantity: number }[], listings: CouponListingRow[]): CouponLine[] {
    return items.flatMap((item) => {
        const listing = listings.find(row => row.id === item.listingId)
        return listing && isListingPurchasable(listing) ? [toCouponLine(listing, item.quantity)] : []
    })
}

// 一列的實收金額（扣掉加購少收的部分）：最低消費、百分比折扣與分攤都以這個金額計算
function getLineAmount(line: CouponLine): number {
    return line.unitPrice * line.quantity - (line.addOnDiscount ?? 0)
}

function matches<T>(list: T[], value: T | null): boolean {
    return !list.length || (value !== null && list.includes(value))
}

export function isCouponScopeAll(scope: CouponScope): boolean {
    return Object.values(scope).every(list => !list.length)
}

export function isLineInCouponScope(line: CouponLine, scope: CouponScope): boolean {
    return matches(scope.listingIds, line.listingId)
        && matches(scope.brands, line.brand)
        && matches(scope.types, line.type)
        && matches(scope.scales, line.scale)
        && matches(scope.themes, line.theme)
        && matches(scope.statuses, line.status)
}

// 百分比折扣的折數文字：折掉 10% 是「9 折」、折掉 15% 是「85 折」
export function formatPercentOff(percentOff: number): string {
    const rest = 100 - percentOff
    return rest % 10 === 0 ? `${rest / 10} 折` : `${rest} 折`
}

// 優惠內容（票根的大字，要短）：百分比折扣的折抵上限放在 describeCouponConditions
export function describeCouponRule(rule: Pick<CouponRule, 'discountType' | 'discountValue'> & { coinBonus?: number }): string {
    switch (rule.discountType) {
        case CouponDiscountType.折抵金額: return `折 ${formatNtd(rule.discountValue)}`
        case CouponDiscountType.百分比折扣: return `打 ${formatPercentOff(rule.discountValue)}`
        case CouponDiscountType.免運費: return '免運費'
        case CouponDiscountType.只送模幣: return `送 ${formatCoins(rule.coinBonus ?? 0)}`
        default: return ''
    }
}

// 給買家看的使用條件（範圍裡的指定商品只說「限指定商品」，名稱由呼叫端另外處理）
export function describeCouponConditions(coupon: CouponRule & Pick<CouponLimits, 'perUserLimit' | 'totalLimit'> & { distribution?: CouponDistribution }): string[] {
    const { scope } = coupon
    const conditions: string[] = []
    if (coupon.discountType === CouponDiscountType.百分比折扣 && coupon.maxDiscount) conditions.push(`最多折 ${formatNtd(coupon.maxDiscount)}`)
    if (coupon.minSpend > 0) conditions.push(`${isCouponScopeAll(scope) ? '商品' : '適用商品'}滿 ${formatNtd(coupon.minSpend)}`)
    if (scope.listingIds.length) conditions.push('限指定商品')
    if (scope.brands.length) conditions.push(`限品牌：${scope.brands.join('、')}`)
    if (scope.types.length) conditions.push(`限類型：${scope.types.join('、')}`)
    if (scope.scales.length) conditions.push(`限比例：${scope.scales.join('、')}`)
    if (scope.themes.length) conditions.push(`限題材：${scope.themes.join('、')}`)
    if (scope.statuses.length) conditions.push(`限商品狀態：${scope.statuses.map(status => ModelStatus[status]).join('、')}`)
    if (coupon.discountType === CouponDiscountType.免運費) conditions.push('只折基本運費（不含追加運費）')
    if (isCoinOnlyCoupon(coupon)) conditions.push(coupon.distribution === CouponDistribution.會員專屬 ? '發放時直接存入模幣' : '在「優惠券與模幣」輸入代碼領取')
    else if (coupon.coinBonus > 0) conditions.push(`另送 ${formatCoins(coupon.coinBonus)}（訂單完成後入帳）`)
    if (coupon.perUserLimit && !isCoinOnlyCoupon(coupon)) conditions.push(`每人限用 ${coupon.perUserLimit} 次`)
    if (coupon.totalLimit) conditions.push(`限量 ${coupon.totalLimit} 張`)
    return conditions
}

// 期間與次數：可以用回傳 null，否則回傳原因；userUsed 為這位會員已用過的次數
export function getCouponLimitError(coupon: CouponLimits, userUsed: number, now = new Date()): string | null {
    if (!coupon.isActive) return '這張優惠券已停用'
    if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now.getTime()) return '這張優惠券還沒開始'
    if (coupon.endsAt && new Date(coupon.endsAt).getTime() <= now.getTime()) return '這張優惠券已過期'
    if (coupon.totalLimit !== null && coupon.usedCount >= coupon.totalLimit) return '這張優惠券已被領用完畢'
    if (coupon.perUserLimit !== null && userUsed >= coupon.perUserLimit) return `您已用過這張優惠券（每人限用 ${coupon.perUserLimit} 次）`
    return null
}

// 會員專屬券能不能發放（站長發券、節慶禮、洞洞樂共用）：停用、過期、用完的不能發；還沒開始的一般券可以先發（到期間才能用），
// 只送模幣的券發放時就入帳，要到開始日才能發，否則站長設的開始日沒有作用
export const COIN_COUPON_NOT_STARTED_ERROR = '只送模幣的券發放時就會入帳，要到開始日才能發放'
export function getCouponGrantError(coupon: CouponLimits & { discountType: CouponDiscountType | string }, now = new Date()): string | null {
    const error = getCouponLimitError({ ...coupon, startsAt: null, perUserLimit: null }, 0, now)
    if (error) return error
    if (isCoinOnlyCoupon(coupon) && coupon.startsAt && new Date(coupon.startsAt).getTime() > now.getTime()) return COIN_COUPON_NOT_STARTED_ERROR
    return null
}

// 湊單進度：還沒達最低消費時回傳差多少，已達到或沒有最低消費時回傳 null
export function buildSpendProgress(minSpend: number, current: number, scopeAll: boolean): CouponSpendProgress | null {
    if (minSpend <= 0 || current >= minSpend) return null
    return { minSpend, current, shortfall: minSpend - current, scopeAll }
}

// 這張券在目前購物車是否只差最低消費：購物車要有適用的商品才算（沒有適用商品時湊單也不一定湊得到）
export function getCouponSpendProgress(rule: Pick<CouponRule, 'minSpend' | 'scope'>, lines: CouponLine[]): CouponSpendProgress | null {
    const eligible = lines.filter(line => isLineInCouponScope(line, rule.scope))
    if (!eligible.length) return null
    return buildSpendProgress(rule.minSpend, eligible.reduce((sum, line) => sum + getLineAmount(line), 0), isCouponScopeAll(rule.scope))
}

// 湊單提示的排序：差最少的在前面
export function sortBySpendShortfall<T extends { progress?: CouponSpendProgress | null }>(items: T[]): (T & { progress: CouponSpendProgress })[] {
    return items
        .filter((item): item is T & { progress: CouponSpendProgress } => !!item.progress)
        .sort((a, b) => a.progress.shortfall - b.progress.shortfall)
}

// 這張券用在這些商品上折多少：只算適用範圍內的商品；免運折抵基本運費
export function calculateCouponDiscount(rule: CouponRule, lines: CouponLine[], shippingFee: number): InputResult<{ discount: number, eligibleSubtotal: number }> {
    if (isCoinOnlyCoupon(rule)) return { error: '只送模幣的優惠券請到「優惠券與模幣」領取，結帳時不能使用' }
    const eligible = lines.filter(line => isLineInCouponScope(line, rule.scope))
    if (!eligible.length) return { error: '購物車沒有適用這張優惠券的商品' }
    const eligibleSubtotal = eligible.reduce((sum, line) => sum + getLineAmount(line), 0)
    if (eligibleSubtotal < rule.minSpend) {
        return { error: `${isCouponScopeAll(rule.scope) ? '商品' : '適用商品'}需滿 ${formatNtd(rule.minSpend)}（目前 ${formatNtd(eligibleSubtotal)}）` }
    }
    let discount = 0
    switch (rule.discountType) {
        case CouponDiscountType.折抵金額:
            discount = Math.min(rule.discountValue, eligibleSubtotal)
            break
        case CouponDiscountType.百分比折扣:
            discount = Math.floor(eligibleSubtotal * rule.discountValue / 100)
            if (rule.maxDiscount) discount = Math.min(discount, rule.maxDiscount)
            break
        case CouponDiscountType.免運費:
            if (shippingFee <= 0) return { error: '這筆訂單不需運費，免運券無法折抵' }
            discount = shippingFee
            break
    }
    //整筆（全部商品＋運費）至少留 COUPON_MIN_PAYABLE 元要付
    const orderTotal = lines.reduce((sum, line) => sum + getLineAmount(line), 0) + shippingFee
    discount = Math.min(discount, orderTotal - COUPON_MIN_PAYABLE)
    if (discount <= 0) return { error: '這張優惠券在目前的購物車折抵金額為 0' }
    return { data: { discount, eligibleSubtotal } }
}

// 折抵金額依各列金額比例分攤（最大餘數法，合計剛好等於折抵金額）；amounts 為各列金額，不適用的列傳 0
export function allocateDiscount(amounts: number[], discount: number): number[] {
    const total = amounts.reduce((sum, amount) => sum + amount, 0)
    if (total <= 0 || discount <= 0) return amounts.map(() => 0)
    const capped = Math.min(discount, total)
    const raw = amounts.map(amount => amount * capped / total)
    const shares = raw.map(Math.floor)
    let rest = capped - shares.reduce((sum, share) => sum + share, 0)
    const order = raw.map((value, index) => ({ index, fraction: value - Math.floor(value) }))
        .filter(({ index }) => amounts[index] > 0)
        .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
    for (const { index } of order) {
        if (rest <= 0) break
        shares[index] += 1
        rest -= 1
    }
    return shares
}

// 每列分攤的折抵金額：只有金額類（固定金額、百分比）分攤到適用範圍內的商品，免運不分攤
export function getCouponLineShares(rule: CouponRule, lines: CouponLine[], discount: number): number[] {
    if (rule.discountType === CouponDiscountType.免運費) return lines.map(() => 0)
    const amounts = lines.map(line => isLineInCouponScope(line, rule.scope) ? getLineAmount(line) : 0)
    return allocateDiscount(amounts, discount)
}

// 確認入帳時記的每件賣出價：(單價 × 數量 − 分攤的折抵) ÷ 數量，取到小數 2 位；有加購價時 discountShare 傳優惠折抵與加購少收的合計
// 除不盡時賣價 × 數量跟實收會差幾分錢（每列最多 數量 × 0.005 元），屬於允許的誤差；不拆成多筆購買紀錄，退款才能整筆還原
export function getDiscountedUnitPrice(unitPrice: number, quantity: number, discountShare: number): number {
    if (!discountShare || quantity <= 0) return unitPrice
    return Math.round(((unitPrice * quantity - discountShare) / quantity) * 100) / 100
}

// 給買家看的券資訊（結帳、我的優惠券、前台宣傳共用）
type SummarySource = CouponRule & Pick<CouponLimits, 'perUserLimit' | 'totalLimit' | 'startsAt' | 'endsAt'>
    & { id: number, title: string, description: string, distribution: CouponDistribution }
export function toCouponSummary(coupon: SummarySource): CouponSummary {
    const toIso = (value: string | Date | null) => value ? new Date(value).toISOString() : null
    return {
        id: coupon.id,
        title: coupon.title,
        description: coupon.description,
        distribution: coupon.distribution,
        ruleText: describeCouponRule(coupon),
        discountType: coupon.discountType,
        coinBonus: coupon.coinBonus,
        conditions: describeCouponConditions(coupon),
        startsAt: toIso(coupon.startsAt),
        endsAt: toIso(coupon.endsAt),
    }
}

// 文字欄位：去頭尾空白；含控制字元或超過長度回傳錯誤
function readText(value: unknown, label: string, maxLength: number, required: boolean): InputResult<string> {
    if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
    const text = (value ?? '').trim()
    if (!text) return required ? { error: `請填寫${label}` } : { data: '' }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0009\u000B-\u001F\u007F]/.test(text)) return { error: `${label}含有不允許的字元` }
    if (Array.from(text).length > maxLength) return { error: `${label}最多 ${maxLength} 字` }
    return { data: text }
}

// 正整數欄位：空值回傳 null（不限）
function readOptionalInt(value: unknown, label: string, min: number, max: number): InputResult<number | null> {
    if (value === null || value === undefined || value === '') return { data: null }
    const number = Number(value)
    if (!Number.isInteger(number) || number < min || number > max) return { error: `${label}必須是 ${min}～${max} 的整數` }
    return { data: number }
}

function readDate(value: unknown, label: string): InputResult<string | null> {
    if (value === null || value === undefined || value === '') return { data: null }
    const date = new Date(typeof value === 'string' ? value : NaN)
    if (Number.isNaN(date.getTime())) return { error: `${label}格式不正確` }
    return { data: date.toISOString() }
}

function readStringList(value: unknown, label: string, allowed?: string[]): InputResult<string[]> {
    if (value === undefined || value === null) return { data: [] }
    if (!Array.isArray(value) || value.length > COUPON_SCOPE_MAX_ITEMS) return { error: `${label}格式不正確` }
    const list: string[] = []
    for (const item of value) {
        if (typeof item !== 'string' || !item.trim() || item.length > 60) return { error: `${label}格式不正確` }
        if (allowed && !allowed.includes(item)) return { error: `${label}有不存在的選項` }
        if (!list.includes(item)) list.push(item)
    }
    return { data: list }
}

function readIntList(value: unknown, label: string, allowed?: number[]): InputResult<number[]> {
    if (value === undefined || value === null) return { data: [] }
    if (!Array.isArray(value) || value.length > COUPON_SCOPE_MAX_ITEMS) return { error: `${label}格式不正確` }
    const list: number[] = []
    for (const item of value) {
        const number = Number(item)
        if (!Number.isInteger(number) || number < 0) return { error: `${label}格式不正確` }
        if (allowed && !allowed.includes(number)) return { error: `${label}有不存在的選項` }
        if (!list.includes(number)) list.push(number)
    }
    return { data: list }
}

// 站長新增/編輯優惠券的欄位白名單檢查（前端與 server 共用）；品牌、比例、題材是否存在、指定商品是否存在由 server 另外檢查
export function parseCouponInput(body: unknown): InputResult<CouponInput> {
    const source = (body ?? {}) as Record<string, unknown>
    const name = readText(source.name, '名稱', COUPON_NAME_MAX_LENGTH, true)
    if (name.error !== undefined) return name
    const title = readText(source.title, '買家看到的名稱', COUPON_TITLE_MAX_LENGTH, true)
    if (title.error !== undefined) return title
    const description = readText(source.description, '說明', COUPON_DESCRIPTION_MAX_LENGTH, false)
    if (description.error !== undefined) return description

    const distribution = source.distribution as CouponDistribution
    if (!Object.values(CouponDistribution).includes(distribution)) return { error: '請選擇發放方式' }
    let code: string | null = null
    if (distribution === CouponDistribution.優惠碼) {
        code = normalizeCouponCode(source.code)
        if (!code) return { error: '優惠碼必須是 6～20 碼英文、數字或連字號' }
    }

    const discountType = source.discountType as CouponDiscountType
    if (!Object.values(CouponDiscountType).includes(discountType)) return { error: '請選擇折扣方式' }
    let discountValue = 0
    let maxDiscount: number | null = null
    if (discountType === CouponDiscountType.折抵金額) {
        const value = readOptionalInt(source.discountValue, '折抵金額', 1, COUPON_AMOUNT_MAX)
        if (value.error !== undefined) return value
        if (value.data === null) return { error: '請填寫折抵金額' }
        discountValue = value.data
    }
    else if (discountType === CouponDiscountType.百分比折扣) {
        const value = readOptionalInt(source.discountValue, '折扣百分比', 1, 99)
        if (value.error !== undefined) return value
        if (value.data === null) return { error: '請填寫折扣百分比' }
        discountValue = value.data
        const max = readOptionalInt(source.maxDiscount, '最多折抵金額', 1, COUPON_AMOUNT_MAX)
        if (max.error !== undefined) return max
        maxDiscount = max.data
    }

    const coinOnly = discountType === CouponDiscountType.只送模幣
    const coinBonus = readCoinAmount(source.coinBonus, '另送模幣', 0)
    if (coinBonus.error !== undefined) return coinBonus
    if (coinOnly) {
        if (!coinBonus.data) return { error: '只送模幣的優惠券請填寫要送幾枚模幣' }
        if (distribution === CouponDistribution.自動套用) return { error: '只送模幣的優惠券只能用公開優惠碼或指定會員專屬發放' }
    }
    const minSpend = coinOnly ? { data: 0 } : readOptionalInt(source.minSpend, '最低消費', 0, COUPON_AMOUNT_MAX)
    if (minSpend.error !== undefined) return minSpend
    const startsAt = readDate(source.startsAt, '開始時間')
    if (startsAt.error !== undefined) return startsAt
    const endsAt = readDate(source.endsAt, '結束時間')
    if (endsAt.error !== undefined) return endsAt
    if (startsAt.data && endsAt.data && new Date(startsAt.data) >= new Date(endsAt.data)) return { error: '結束時間要晚於開始時間' }
    const totalLimit = readOptionalInt(source.totalLimit, '總使用次數', 1, COUPON_LIMIT_MAX)
    if (totalLimit.error !== undefined) return totalLimit
    //只送模幣的券每人只能領一次
    const perUserLimit = coinOnly ? { data: 1 } : readOptionalInt(source.perUserLimit, '每人可用次數', 1, COUPON_LIMIT_MAX)
    if (perUserLimit.error !== undefined) return perUserLimit

    const rawScope = (source.scope ?? {}) as Record<string, unknown>
    const listingIds = readIntList(rawScope.listingIds, '指定商品')
    if (listingIds.error !== undefined) return listingIds
    const brands = readStringList(rawScope.brands, '品牌')
    if (brands.error !== undefined) return brands
    const types = readStringList(rawScope.types, '類型', COUPON_TYPE_OPTIONS)
    if (types.error !== undefined) return types
    const scales = readStringList(rawScope.scales, '比例')
    if (scales.error !== undefined) return scales
    const themes = readStringList(rawScope.themes, '題材')
    if (themes.error !== undefined) return themes
    const statuses = readIntList(rawScope.statuses, '商品狀態', LISTABLE_STATUSES)
    if (statuses.error !== undefined) return statuses

    return {
        data: {
            name: name.data,
            title: title.data,
            description: description.data,
            distribution,
            code,
            discountType,
            discountValue,
            maxDiscount,
            minSpend: minSpend.data ?? 0,
            startsAt: startsAt.data,
            endsAt: endsAt.data,
            totalLimit: totalLimit.data,
            perUserLimit: perUserLimit.data,
            //只送模幣的券不看購物車，範圍一律清空
            scope: coinOnly ? { ...EMPTY_COUPON_SCOPE } : { listingIds: listingIds.data, brands: brands.data, types: types.data, scales: scales.data, themes: themes.data, statuses: statuses.data },
            coinBonus: coinBonus.data ?? 0,
            //會員專屬券一律不宣傳
            promote: distribution !== CouponDistribution.會員專屬 && source.promote !== false,
            isActive: source.isActive !== false,
        },
    }
}

// 發券時輸入的 Email：逗號、空白或換行分隔，去重、轉小寫；格式不符回傳錯誤
export function parseGrantEmails(value: unknown): InputResult<string[]> {
    if (value === undefined || value === null || value === '') return { data: [] }
    const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[\s,，;；]+/) : null
    if (!raw) return { error: 'Email 格式不正確' }
    const emails: string[] = []
    for (const item of raw) {
        if (typeof item !== 'string') return { error: 'Email 格式不正確' }
        const email = item.trim().toLowerCase()
        if (!email) continue
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: `「${email}」不是正確的 Email` }
        if (!emails.includes(email)) emails.push(email)
    }
    if (emails.length > COUPON_GRANT_EMAILS_MAX) return { error: `一次最多 ${COUPON_GRANT_EMAILS_MAX} 個 Email` }
    return { data: emails }
}

// 站長表單：期間用日期挑選，開始日從當天 00:00 起、結束日用到當天結束（存成隔天 00:00，判斷時用「早於結束時間」）
export function toCouponPeriod(startDate: Date | string | null, endDate: Date | string | null): { startsAt: string | null, endsAt: string | null } {
    const dayStart = (value: Date | string, offsetDays = 0) => {
        const date = new Date(value)
        return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays).toISOString()
    }
    return {
        startsAt: startDate ? dayStart(startDate) : null,
        endsAt: endDate ? dayStart(endDate, 1) : null,
    }
}
// 反過來：把存的期間換回表單上顯示的開始日、結束日
export function fromCouponPeriod(startsAt: string | null, endsAt: string | null): { startDate: Date | null, endDate: Date | null } {
    return {
        startDate: startsAt ? new Date(startsAt) : null,
        endDate: endsAt ? new Date(new Date(endsAt).getTime() - 1) : null,
    }
}

// 站長後台列表顯示的期間文字（優惠券、加購活動共用）；formatDate 由呼叫端傳入日期格式
export function formatPeriodText(startsAt: string | null, endsAt: string | null, formatDate: (date: Date) => string): string {
    const { startDate, endDate } = fromCouponPeriod(startsAt, endsAt)
    if (!startDate && !endDate) return '不限'
    return `${startDate ? formatDate(startDate) : '即日起'} ～ ${endDate ? formatDate(endDate) : '不限'}`
}

// 站長後台列表顯示的狀態
export function getAdminCouponStatus(coupon: CouponLimits, now = new Date()): { label: string, active: boolean } {
    if (!coupon.isActive) return { label: '已停用', active: false }
    if (coupon.endsAt && new Date(coupon.endsAt) <= now) return { label: '已結束', active: false }
    if (coupon.totalLimit !== null && coupon.usedCount >= coupon.totalLimit) return { label: '已用完', active: false }
    if (coupon.startsAt && new Date(coupon.startsAt) > now) return { label: '尚未開始', active: false }
    return { label: '進行中', active: true }
}

// 我的優惠券裡目前可以用的張數（會員專屬券＋全站優惠）：頭像選單「我的優惠券」旁的數字，跟我的優惠券頁的「可使用」一致
export function countUsableMyCoupons(coupons: MyCouponsResponse): number {
    return coupons.member.filter(coupon => coupon.usable).length + coupons.sitewide.filter(coupon => coupon.usable).length
}
