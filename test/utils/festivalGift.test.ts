import { describe, it, expect } from 'vitest'
import type { FestivalGiftOptionKey } from '~/types/festivalGift'
import { COIN_COUPON_NOT_STARTED_ERROR } from '~/utils/coupon'
import {
    FESTIVAL_GIFT_ENDING_SOON_DAYS, FESTIVAL_GIFT_OPTIONS_MAX, buildMyFestivalGiftNotice, describeFestivalGiftEndingSoon, getClaimedFestivalGiftLink, getClaimedKitGiftPaths, getFestivalGiftAdminStatus, getFestivalGiftDaysLeft, getFestivalGiftPhase, isFestivalGiftActive, isFestivalGiftSlug,
    FESTIVAL_COIN_COUPON_LATE_ERROR, getFestivalCouponSetupIssue, listFestivalGiftOptionKeys, parseFestivalGiftInput, parseFestivalGiftOptionKey, pickFestivalGiftClaim, toFestivalCouponReason,
} from '~/utils/festivalGift'

const START = '2027-01-01T00:00:00.000Z'
const END = '2027-01-15T00:00:00.000Z'
const MID = new Date('2027-01-05T00:00:00.000Z')
const input = (overrides: Record<string, unknown> = {}) => ({
    slug: 'new-year-2027', name: '2027 新年禮', title: '2027 新年禮', description: '新年快樂', message: '吉羊如意',
    mode: 'one', kitSlugs: ['new-year-goat-2027'], couponIds: [3], isActive: true, startsAt: START, endsAt: END, ...overrides,
})

describe('期間與狀態', () => {
    it('啟用、已開始、未結束才算進行中（結束時間不含）', () => {
        const gift = { isActive: true, startsAt: START, endsAt: END }
        expect(isFestivalGiftActive(gift, MID)).toBe(true)
        expect(isFestivalGiftActive(gift, new Date(END))).toBe(false)
        expect(getFestivalGiftPhase(gift, new Date('2026-12-31T00:00:00.000Z'))).toBe('upcoming')
        expect(getFestivalGiftPhase({ ...gift, isActive: false }, MID)).toBe('ended')
    })
    it('後台狀態文字', () => {
        const gift = { isActive: true, startsAt: START, endsAt: END }
        expect(getFestivalGiftAdminStatus(gift, MID)).toEqual({ label: '進行中', active: true })
        expect(getFestivalGiftAdminStatus({ ...gift, isActive: false }, MID).label).toBe('已停用')
        expect(getFestivalGiftAdminStatus(gift, new Date(END)).label).toBe('已結束')
        expect(getFestivalGiftAdminStatus(gift, new Date('2026-12-01T00:00:00.000Z')).label).toBe('尚未開始')
    })
})

describe('網址代碼與選項代碼', () => {
    it('網址代碼只接受小寫英文、數字、連字號，開頭結尾不能是連字號', () => {
        expect(isFestivalGiftSlug('new-year-2027')).toBe(true)
        expect(isFestivalGiftSlug('New-Year')).toBe(false)
        expect(isFestivalGiftSlug('-new')).toBe(false)
        expect(isFestivalGiftSlug('a/b')).toBe(false)
        expect(isFestivalGiftSlug('a'.repeat(41))).toBe(false)
    })
    it('選項代碼解析', () => {
        expect(parseFestivalGiftOptionKey('kit:new-year-goat-2027')).toEqual({ type: 'kit', slug: 'new-year-goat-2027' })
        expect(parseFestivalGiftOptionKey('coupon:12')).toEqual({ type: 'coupon', id: 12 })
        expect(parseFestivalGiftOptionKey('coupon:0')).toBeNull()
        expect(parseFestivalGiftOptionKey('coupon:99999999999')).toBeNull()
        expect(parseFestivalGiftOptionKey('kit:../x')).toBeNull()
        expect(parseFestivalGiftOptionKey(12)).toBeNull()
    })
    it('選項順序：套件在前、券在後', () => {
        expect(listFestivalGiftOptionKeys({ kitSlugs: ['a', 'b'], couponIds: [3] })).toEqual(['kit:a', 'kit:b', 'coupon:3'])
    })
})

describe('領取時要給哪些選項', () => {
    const keys: FestivalGiftOptionKey[] = ['kit:a', 'coupon:3']
    it('只能選一個：要帶選項、選項要在活動裡且可以領', () => {
        expect(pickFestivalGiftClaim('one', keys, new Set(keys), 'coupon:3')).toEqual({ data: ['coupon:3'] })
        expect(pickFestivalGiftClaim('one', keys, new Set(keys), null).error).toBeTruthy()
        expect(pickFestivalGiftClaim('one', keys, new Set(keys), 'coupon:9').error).toBeTruthy()
        expect(pickFestivalGiftClaim('one', keys, new Set(['kit:a']), 'coupon:3').error).toBeTruthy()
    })
    it('全部都能領：給所有可以領的，一個都沒有時回錯誤', () => {
        expect(pickFestivalGiftClaim('all', keys, new Set(keys), null)).toEqual({ data: keys })
        expect(pickFestivalGiftClaim('all', keys, new Set(['coupon:3']), 'kit:a')).toEqual({ data: ['coupon:3'] })
        expect(pickFestivalGiftClaim('all', keys, new Set(), null).error).toBeTruthy()
    })
})

describe('站長表單欄位檢查', () => {
    it('合法資料：網址代碼轉小寫、去掉重複選項', () => {
        const result = parseFestivalGiftInput(input({ slug: ' New-Year-2027 ', kitSlugs: ['a', 'a'], couponIds: [3, 3, 4] }))
        expect(result.error).toBeUndefined()
        expect(result.data?.slug).toBe('new-year-2027')
        expect(result.data?.kitSlugs).toEqual(['a'])
        expect(result.data?.couponIds).toEqual([3, 4])
    })
    it('必填與格式', () => {
        expect(parseFestivalGiftInput(input({ slug: '' })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ slug: '新年' })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ name: ' ' })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ title: 'x'.repeat(31) })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ mode: 'some' })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ couponIds: ['3'] })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ kitSlugs: ['A B'] })).error).toBeTruthy()
    })
    it('選項數量：至少一個、合計有上限、只能選一個時至少兩個', () => {
        expect(parseFestivalGiftInput(input({ kitSlugs: [], couponIds: [] })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ kitSlugs: [], couponIds: Array.from({ length: FESTIVAL_GIFT_OPTIONS_MAX + 1 }, (_, i) => i + 1) })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ couponIds: [] })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ mode: 'all', couponIds: [] })).error).toBeUndefined()
    })
    it('期間：結束要晚於開始', () => {
        expect(parseFestivalGiftInput(input({ endsAt: START })).error).toBeTruthy()
        expect(parseFestivalGiftInput(input({ startsAt: 'x' })).error).toBeTruthy()
    })
})

describe('快結束提醒', () => {
    it('剩幾天：不滿一天算一天、已結束是 0', () => {
        expect(getFestivalGiftDaysLeft(END, new Date('2027-01-14T10:00:00.000Z'))).toBe(1)
        expect(getFestivalGiftDaysLeft(END, new Date('2027-01-12T00:00:00.000Z'))).toBe(3)
        expect(getFestivalGiftDaysLeft(END, new Date(END))).toBe(0)
    })
    it('剩 3 天以內才提醒，最後一天特別標示', () => {
        expect(describeFestivalGiftEndingSoon(END, new Date('2027-01-14T10:00:00.000Z'))).toBe('今天最後一天')
        expect(describeFestivalGiftEndingSoon(END, new Date('2027-01-12T00:00:00.000Z'))).toBe(`只剩 ${FESTIVAL_GIFT_ENDING_SOON_DAYS} 天`)
        expect(describeFestivalGiftEndingSoon(END, MID)).toBeNull()
        expect(describeFestivalGiftEndingSoon(END, new Date(END))).toBeNull()
    })
})

describe('已領取橫幅的連結', () => {
    it('領到一盒直接進那一盒，好幾盒到我的禮物，沒有套件到我的優惠券', () => {
        expect(getClaimedFestivalGiftLink([12])).toEqual({ to: '/User/Gifts/12', label: '去拼裝' })
        expect(getClaimedFestivalGiftLink([12, 13])).toEqual({ to: '/User/Gifts', label: '去拼裝' })
        expect(getClaimedFestivalGiftLink([])).toEqual({ to: '/User/Coupons', label: '看優惠券' })
    })
})

describe('getClaimedKitGiftPaths', () => {
    it('每一盒套件連到自己那一份禮物，同一盒好幾份連到第一份', () => {
        expect(getClaimedKitGiftPaths([12, 13, 14], ['goat', 'robot', 'goat'])).toEqual({ goat: '/User/Gifts/12', robot: '/User/Gifts/13' })
        expect(getClaimedKitGiftPaths([], [])).toEqual({})
    })
})

describe('buildMyFestivalGiftNotice', () => {
    const active = (slug: string, kits: string[], coupons: number[]) => ({
        banner: { slug, title: `${slug} 標題`, endsAt: END },
        claimableKitSlugs: kits,
        claimableCouponIds: coupons,
    })

    it('還沒領、還有套件或自己沒有的券可以領的才算可以領', () => {
        const notice = buildMyFestivalGiftNotice(
            [active('kit-only', ['goat'], []), active('owned-coupon', [], [3]), active('new-coupon', [], [3, 4])],
            [], [3], [],
        )
        expect(notice.unclaimed).toEqual([
            { slug: 'kit-only', title: 'kit-only 標題', endsAt: END },
            { slug: 'new-coupon', title: 'new-coupon 標題', endsAt: END },
        ])
        expect(notice.claimed).toEqual([])
    })

    it('領過的活動不算可以領，並附上從這個活動領到、目前還在的套件禮物', () => {
        const notice = buildMyFestivalGiftNotice(
            [active('a', ['goat'], []), active('b', ['robot'], [])],
            [{ id: 1, slug: 'a' }],
            [],
            [{ id: 10, kitSlug: 'goat', festivalGiftId: 1 }, { id: 11, kitSlug: 'robot', festivalGiftId: 2 }, { id: 12, kitSlug: 'robot', festivalGiftId: 1 }],
        )
        expect(notice.unclaimed.map(item => item.slug)).toEqual(['b'])
        expect(notice.claimed).toEqual([{ slug: 'a', kitGiftIds: [10, 12], kitSlugs: ['goat', 'robot'] }])
    })

    it('領過但套件被收回：claimed 照樣列出，套件清單是空的', () => {
        expect(buildMyFestivalGiftNotice([active('a', ['goat'], [])], [{ id: 1, slug: 'a' }], [], []).claimed)
            .toEqual([{ slug: 'a', kitGiftIds: [], kitSlugs: [] }])
    })

    it('沒有進行中的活動時兩邊都是空的', () => {
        expect(buildMyFestivalGiftNotice([], [], [], [])).toEqual({ unclaimed: [], claimed: [] })
    })
})

describe('券能不能加進活動與領取頁原因', () => {
    it('只送模幣的券還沒開始：開始日不晚於活動開始日可以加入，晚於或沒有日期則擋下', () => {
        expect(getFestivalCouponSetupIssue(COIN_COUPON_NOT_STARTED_ERROR, START, START)).toBeNull()
        expect(getFestivalCouponSetupIssue(COIN_COUPON_NOT_STARTED_ERROR, '2026-12-31T00:00:00.000Z', START)).toBeNull()
        expect(getFestivalCouponSetupIssue(COIN_COUPON_NOT_STARTED_ERROR, '2027-01-02T00:00:00.000Z', START)).toBe(FESTIVAL_COIN_COUPON_LATE_ERROR)
        expect(getFestivalCouponSetupIssue(COIN_COUPON_NOT_STARTED_ERROR, START, null)).toBe(FESTIVAL_COIN_COUPON_LATE_ERROR)
    })
    it('其他原因照原樣回傳，可以發的回 null', () => {
        expect(getFestivalCouponSetupIssue('這張優惠券已過期', START, START)).toBe('這張優惠券已過期')
        expect(getFestivalCouponSetupIssue(null, null, START)).toBeNull()
    })
    it('領取頁：還沒開始照實說，其餘統一說法', () => {
        expect(toFestivalCouponReason(COIN_COUPON_NOT_STARTED_ERROR)).toBe('優惠券還沒開始')
        expect(toFestivalCouponReason('這張優惠券已過期')).toBe('優惠券已領完或已結束')
        expect(toFestivalCouponReason(null)).toBeNull()
    })
})
