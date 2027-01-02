import { FESTIVAL_GIFT_MODES, type FestivalGiftInput, type FestivalGiftMode, type FestivalGiftOption, type FestivalGiftOptionKey, type MyFestivalGiftNotice } from '~/types/festivalGift'
import { parseKitGiftMessage } from './digitalKit'
import { COIN_COUPON_NOT_STARTED_ERROR } from './coupon'
import type { InputResult } from './modelInput'

// 節慶禮的共用規則（後台表單、server 檢查、前台領取頁共用）；規則見 docs/festival-gift.md

export const FESTIVAL_GIFT_NAME_MAX_LENGTH = 30
export const FESTIVAL_GIFT_TITLE_MAX_LENGTH = 30
export const FESTIVAL_GIFT_DESCRIPTION_MAX_LENGTH = 200
export const FESTIVAL_GIFT_SLUG_MAX_LENGTH = 40
// 一個活動最多幾個選項：領取頁一次看得完
export const FESTIVAL_GIFT_OPTIONS_MAX = 6
// 網址代碼：小寫英文、數字、連字號，開頭結尾不能是連字號
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/
const KIT_SLUG_PATTERN = /^[a-z0-9-]{1,60}$/

// 券能不能加進節慶禮：只送模幣的券要到開始日才能發，但券開始日不晚於活動開始日時，活動一開放券就已開始，可以先加進活動（會員領取時仍會再檢查）
export const FESTIVAL_COIN_COUPON_LATE_ERROR = '只送模幣的券要到開始日才能發放，券的開始日不能晚於節慶禮開始日'
export function getFestivalCouponSetupIssue(grantIssue: string | null, couponStartsAt: Date | string | null, giftStartsAt: Date | string | null): string | null {
    if (grantIssue !== COIN_COUPON_NOT_STARTED_ERROR) return grantIssue
    if (couponStartsAt && giftStartsAt && new Date(couponStartsAt).getTime() <= new Date(giftStartsAt).getTime()) return null
    return FESTIVAL_COIN_COUPON_LATE_ERROR
}

// 領取頁給會員看的券不能領原因：還沒開始的照實說，其餘統一說法
export function toFestivalCouponReason(grantIssue: string | null): string | null {
    if (!grantIssue) return null
    return grantIssue === COIN_COUPON_NOT_STARTED_ERROR ? '優惠券還沒開始' : '優惠券已領完或已結束'
}

export const FESTIVAL_GIFT_MODE_LABELS: Record<FestivalGiftMode, string> = {
    one: '只能選一個',
    all: '全部都能領',
}

export function isFestivalGiftSlug(value: unknown): value is string {
    return typeof value === 'string' && value.length <= FESTIVAL_GIFT_SLUG_MAX_LENGTH && SLUG_PATTERN.test(value)
}

export function toKitOptionKey(slug: string): FestivalGiftOptionKey {
    return `kit:${slug}`
}

export function toCouponOptionKey(id: number): FestivalGiftOptionKey {
    return `coupon:${id}`
}

// 選項代碼解析：格式不對回 null
export function parseFestivalGiftOptionKey(value: unknown): { type: 'kit', slug: string } | { type: 'coupon', id: number } | null {
    if (typeof value !== 'string') return null
    const kit = /^kit:([a-z0-9-]{1,60})$/.exec(value)
    if (kit) return { type: 'kit', slug: kit[1]! }
    const coupon = /^coupon:([1-9]\d{0,9})$/.exec(value)
    if (coupon && Number(coupon[1]) <= 2147483647) return { type: 'coupon', id: Number(coupon[1]) }
    return null
}

type PeriodSource = { isActive?: boolean, startsAt: string | Date, endsAt: string | Date }
const time = (value: string | Date) => new Date(value).getTime()

// 前台看到的狀態：停用或已結束都算 ended（停用的活動前台當作不存在，由 server 回 404）
export function getFestivalGiftPhase(gift: PeriodSource, now = new Date()): 'upcoming' | 'active' | 'ended' {
    if (gift.isActive === false || time(gift.endsAt) <= now.getTime()) return 'ended'
    return time(gift.startsAt) > now.getTime() ? 'upcoming' : 'active'
}

export function isFestivalGiftActive(gift: PeriodSource, now = new Date()): boolean {
    return getFestivalGiftPhase(gift, now) === 'active'
}

// 站長後台列表顯示的狀態
export function getFestivalGiftAdminStatus(gift: PeriodSource, now = new Date()): { label: string, active: boolean } {
    if (gift.isActive === false) return { label: '已停用', active: false }
    if (time(gift.endsAt) <= now.getTime()) return { label: '已結束', active: false }
    if (time(gift.startsAt) > now.getTime()) return { label: '尚未開始', active: false }
    return { label: '進行中', active: true }
}

// 領取時要給哪些選項：只能選一個時要帶選項、且要可以領；全部都能領時給所有可以領的（一個都沒有時回錯誤）
// available 是目前可以領的選項代碼（套件還有名額、券可以發且這位會員還沒有）
export function pickFestivalGiftClaim(
    mode: FestivalGiftMode,
    optionKeys: FestivalGiftOptionKey[],
    available: Set<FestivalGiftOptionKey>,
    requested: unknown,
): InputResult<FestivalGiftOptionKey[]> {
    if (mode === 'one') {
        const key = optionKeys.find(item => item === requested)
        if (!key) return { error: '請選擇要領的禮物' }
        if (!available.has(key)) return { error: '這個禮物目前不能領，請選擇其他禮物' }
        return { data: [key] }
    }
    const keys = optionKeys.filter(key => available.has(key))
    return keys.length ? { data: keys } : { error: '禮物都被領完了，下次請早' }
}

function readText(value: unknown, label: string, maxLength: number, required: boolean): InputResult<string> {
    if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
    const text = (value ?? '').trim()
    if (!text) return required ? { error: `請填寫${label}` } : { data: '' }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001F\u007F]/.test(text)) return { error: `${label}含有不允許的字元` }
    if (Array.from(text).length > maxLength) return { error: `${label}最多 ${maxLength} 字` }
    return { data: text }
}

function readDate(value: unknown, label: string): InputResult<string> {
    const date = new Date(typeof value === 'string' ? value : NaN)
    if (Number.isNaN(date.getTime())) return { error: `請選擇${label}` }
    return { data: date.toISOString() }
}

// 站長新增/編輯節慶禮的欄位白名單檢查（前端與 server 共用）；套件與優惠券是否存在、能不能發由 server 另外檢查
export function parseFestivalGiftInput(body: unknown): InputResult<FestivalGiftInput> {
    const source = (body ?? {}) as Record<string, unknown>
    const slug = typeof source.slug === 'string' ? source.slug.trim().toLowerCase() : ''
    if (!slug) return { error: '請填寫網址代碼' }
    if (!isFestivalGiftSlug(slug)) return { error: `網址代碼只能用小寫英文、數字與連字號（最多 ${FESTIVAL_GIFT_SLUG_MAX_LENGTH} 字，開頭結尾不能是連字號）` }
    const name = readText(source.name, '名稱', FESTIVAL_GIFT_NAME_MAX_LENGTH, true)
    if (name.error !== undefined) return name
    const title = readText(source.title, '會員看到的活動名稱', FESTIVAL_GIFT_TITLE_MAX_LENGTH, true)
    if (title.error !== undefined) return title
    const description = readText(source.description, '活動說明', FESTIVAL_GIFT_DESCRIPTION_MAX_LENGTH, false)
    if (description.error !== undefined) return description
    const message = parseKitGiftMessage(source.message)
    if (message.error !== undefined) return message
    if (!FESTIVAL_GIFT_MODES.includes(source.mode as FestivalGiftMode)) return { error: '請選擇領取方式' }
    const mode = source.mode as FestivalGiftMode

    if (!Array.isArray(source.kitSlugs) || !source.kitSlugs.every(item => typeof item === 'string' && KIT_SLUG_PATTERN.test(item))) return { error: '套件資料不正確' }
    if (!Array.isArray(source.couponIds) || !source.couponIds.every(item => Number.isInteger(item) && (item as number) > 0 && (item as number) <= 2147483647)) return { error: '優惠券資料不正確' }
    const kitSlugs = [...new Set(source.kitSlugs as string[])]
    const couponIds = [...new Set(source.couponIds as number[])]
    if (!kitSlugs.length && !couponIds.length) return { error: '請至少選一個數位套件或優惠券' }
    if (kitSlugs.length + couponIds.length > FESTIVAL_GIFT_OPTIONS_MAX) return { error: `套件與優惠券合計最多 ${FESTIVAL_GIFT_OPTIONS_MAX} 個` }
    if (mode === 'one' && kitSlugs.length + couponIds.length < 2) return { error: '「只能選一個」至少要有兩個選項，只有一個時請改成「全部都能領」' }

    const startsAt = readDate(source.startsAt, '開始日')
    if (startsAt.error !== undefined) return startsAt
    const endsAt = readDate(source.endsAt, '結束日')
    if (endsAt.error !== undefined) return endsAt
    if (time(endsAt.data) <= time(startsAt.data)) return { error: '結束日不能早於開始日' }

    return {
        data: {
            slug,
            name: name.data,
            title: title.data,
            description: description.data,
            message: message.data,
            mode,
            kitSlugs,
            couponIds,
            isActive: source.isActive !== false,
            startsAt: startsAt.data,
            endsAt: endsAt.data,
        },
    }
}

// 站長設定的選項順序：套件在前、券在後
export function listFestivalGiftOptionKeys(gift: { kitSlugs: string[], couponIds: number[] }): FestivalGiftOptionKey[] {
    return [...gift.kitSlugs.map(toKitOptionKey), ...gift.couponIds.map(toCouponOptionKey)]
}

// 快結束提醒：剩這麼多天以內時，橫幅、頭像選單與領取頁顯示「剩 N 天」
export const FESTIVAL_GIFT_ENDING_SOON_DAYS = 3

// 還剩幾天可以領（結束時間不含，不滿一天算一天）；已結束回 0
export function getFestivalGiftDaysLeft(endsAt: string | Date, now = new Date()): number {
    return Math.max(0, Math.ceil((time(endsAt) - now.getTime()) / 86_400_000))
}

// 橫幅上「已領取」那一行要帶去哪：只領到一盒套件直接進那一盒，好幾盒到我的禮物，沒有套件（只有券或套件被收回）到我的優惠券
export function getClaimedFestivalGiftLink(kitGiftIds: number[]): { to: string, label: string } {
    if (kitGiftIds.length === 1) return { to: `/User/Gifts/${kitGiftIds[0]}`, label: '去拼裝' }
    if (kitGiftIds.length > 1) return { to: '/User/Gifts', label: '去拼裝' }
    return { to: '/User/Coupons', label: '看優惠券' }
}

// 領取頁：領到的每一盒套件連到哪一份禮物（套件 slug → 禮物頁路徑）；kitGiftIds 與 kitSlugs 一一對應，同一盒有好幾份時連到第一份
export function getClaimedKitGiftPaths(kitGiftIds: readonly number[], kitSlugs: readonly string[]): Record<string, string> {
    const paths: Record<string, string> = {}
    kitGiftIds.forEach((id, index) => {
        const slug = kitSlugs[index]
        if (slug && !paths[slug]) paths[slug] = `/User/Gifts/${id}`
    })
    return paths
}

// 快結束時的提醒文字，例如「今天最後一天」「只剩 3 天」；還早或已結束回 null
export function describeFestivalGiftEndingSoon(endsAt: string | Date, now = new Date()): string | null {
    const days = getFestivalGiftDaysLeft(endsAt, now)
    if (!days || days > FESTIVAL_GIFT_ENDING_SOON_DAYS) return null
    return days === 1 ? '今天最後一天' : `只剩 ${days} 天`
}

// 領取頁選項不能選的原因：活動端（套件送完、券結束）或會員已經有這張券；可以選回 null
export function getFestivalGiftOptionBlocker(option: FestivalGiftOption, ownedCouponIds: number[]): string | null {
    if (option.reason) return option.reason
    if (option.type === 'coupon' && ownedCouponIds.includes(option.coupon.id)) return '你已經有這張券了'
    return null
}

// 頭像提示與橫幅（server 端組回應用）：active 是進行中、還有東西可以領的活動；claimed 是會員領過的活動，ownedCouponIds 是會員已經有的券，
// kitGifts 是會員從節慶禮領到、目前還在的套件禮物（依 id 排序）
// 還沒領、而且還有東西可以領的才算 unclaimed（能領的只剩自己已經有的券也不算）；claimed 附上從該活動領到的套件禮物
export function buildMyFestivalGiftNotice(
    active: readonly { banner: { slug: string, title: string, endsAt: string }, claimableKitSlugs: readonly string[], claimableCouponIds: readonly number[] }[],
    claimed: readonly { id: number, slug: string }[],
    ownedCouponIds: readonly number[],
    kitGifts: readonly { id: number, kitSlug: string, festivalGiftId: number | null }[],
): MyFestivalGiftNotice {
    const claimedSlugs = new Set(claimed.map(item => item.slug))
    const owned = new Set(ownedCouponIds)
    return {
        unclaimed: active
            .filter(item => !claimedSlugs.has(item.banner.slug) && (item.claimableKitSlugs.length || item.claimableCouponIds.some(id => !owned.has(id))))
            .map(({ banner }) => ({ slug: banner.slug, title: banner.title, endsAt: banner.endsAt })),
        claimed: claimed.map((gift) => {
            const gifts = kitGifts.filter(item => item.festivalGiftId === gift.id)
            return { slug: gift.slug, kitGiftIds: gifts.map(item => item.id), kitSlugs: gifts.map(item => item.kitSlug) }
        }),
    }
}
