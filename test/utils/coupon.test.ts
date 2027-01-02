import { describe, expect, it } from 'vitest'
import { CouponDiscountType, CouponDistribution, type CouponRule } from '~/types/coupon'
import { ModelStatus } from '~/types/model'
import { ListingStatus } from '~/types/shop'
import { formatCoins } from '~/utils/coin'
import {
    formatGrantResultMessage,
  COUPON_GRANT_EMAILS_MAX, EMPTY_COUPON_SCOPE, allocateDiscount, buildSpendProgress, calculateCouponDiscount, getCouponSpendProgress, sortBySpendShortfall, describeCouponConditions, describeCouponRule,
  formatNtd, formatPercentOff, formatPeriodText, fromCouponPeriod, getAdminCouponStatus, getCouponGrantError, getCouponLimitError, getPurchasableCouponLines, COIN_COUPON_NOT_STARTED_ERROR, toCouponPeriod, getCouponLineShares, getDiscountedUnitPrice, isLineInCouponScope, normalizeCouponCode,
  parseCouponInput, parseGrantEmails, countUsableMyCoupons, type CouponLine, type CouponListingRow,
} from '~/utils/coupon'

function line(overrides: Partial<CouponLine> = {}): CouponLine {
  return { listingId: 1, unitPrice: 1000, quantity: 1, brand: '萬代_BANDAI', type: '科幻', scale: '1:144', theme: '鋼彈', status: ModelStatus.未組裝, ...overrides }
}
function rule(overrides: Partial<CouponRule> = {}): CouponRule {
  return { discountType: CouponDiscountType.折抵金額, discountValue: 100, maxDiscount: null, minSpend: 0, coinBonus: 0, scope: { ...EMPTY_COUPON_SCOPE }, ...overrides }
}
const limits = { isActive: true, startsAt: null, endsAt: null, totalLimit: null, perUserLimit: null, usedCount: 0 }

describe('優惠碼', () => {
  it('去空白、轉大寫，6～20 碼英數字與連字號', () => {
    expect(normalizeCouponCode(' spring-2027 ')).toBe('SPRING-2027')
    expect(normalizeCouponCode('abc12')).toBeNull()
    expect(normalizeCouponCode('含中文的代碼123')).toBeNull()
    expect(normalizeCouponCode(123456)).toBeNull()
  })
})

describe('適用範圍', () => {
  it('全部空白代表全店', () => {
    expect(isLineInCouponScope(line(), EMPTY_COUPON_SCOPE)).toBe(true)
  })
  it('不同欄位要全部符合，同一欄位符合任一個即可', () => {
    const scope = { ...EMPTY_COUPON_SCOPE, brands: ['萬代_BANDAI', '田宮_TAMIYA'], statuses: [ModelStatus.完成品] }
    expect(isLineInCouponScope(line({ status: ModelStatus.完成品 }), scope)).toBe(true)
    expect(isLineInCouponScope(line({ brand: '田宮_TAMIYA', status: ModelStatus.完成品 }), scope)).toBe(true)
    expect(isLineInCouponScope(line(), scope)).toBe(false)
    expect(isLineInCouponScope(line({ brand: null, status: ModelStatus.完成品 }), scope)).toBe(false)
  })
  it('可指定商品', () => {
    const scope = { ...EMPTY_COUPON_SCOPE, listingIds: [2] }
    expect(isLineInCouponScope(line({ listingId: 2 }), scope)).toBe(true)
    expect(isLineInCouponScope(line({ listingId: 1 }), scope)).toBe(false)
  })
})

describe('折扣計算', () => {
  it('固定金額不超過適用商品小計', () => {
    expect(calculateCouponDiscount(rule(), [line()], 60).data).toEqual({ discount: 100, eligibleSubtotal: 1000 })
    expect(calculateCouponDiscount(rule({ discountValue: 5000 }), [line()], 60).data?.discount).toBe(1000)
  })
  it('折抵後整筆至少留 1 元要付', () => {
    expect(calculateCouponDiscount(rule({ discountValue: 5000 }), [line()], 0).data?.discount).toBe(999)
    expect(calculateCouponDiscount(rule(), [line({ unitPrice: 1 })], 0).error).toBeDefined()
  })
  it('百分比折扣無條件捨去，可設最多折抵金額', () => {
    expect(calculateCouponDiscount(rule({ discountType: CouponDiscountType.百分比折扣, discountValue: 15 }), [line({ unitPrice: 999 })], 0).data?.discount).toBe(149)
    expect(calculateCouponDiscount(rule({ discountType: CouponDiscountType.百分比折扣, discountValue: 50, maxDiscount: 200 }), [line()], 0).data?.discount).toBe(200)
  })
  it('免運折抵基本運費，不需運費時不能用', () => {
    const freeShipping = rule({ discountType: CouponDiscountType.免運費, discountValue: 0 })
    expect(calculateCouponDiscount(freeShipping, [line()], 70).data?.discount).toBe(70)
    expect(calculateCouponDiscount(freeShipping, [line()], 0).error).toBeDefined()
  })
  it('最低消費與折扣只算適用範圍內的商品', () => {
    const scoped = rule({ minSpend: 1500, scope: { ...EMPTY_COUPON_SCOPE, themes: ['鋼彈'] } })
    const lines = [line({ unitPrice: 1000 }), line({ listingId: 2, unitPrice: 800, theme: '戰車' })]
    expect(calculateCouponDiscount(scoped, lines, 0).error).toBe(`適用商品需滿 ${formatNtd(1500)}（目前 ${formatNtd(1000)}）`)
    expect(calculateCouponDiscount(rule({ minSpend: 1500 }), lines, 0).data?.eligibleSubtotal).toBe(1800)
    expect(calculateCouponDiscount(rule({ scope: { ...EMPTY_COUPON_SCOPE, themes: ['艦艇'] } }), lines, 0).error).toBe('購物車沒有適用這張優惠券的商品')
  })
  it('有加購價時最低消費、百分比折扣與分攤都以加購後的金額計算', () => {
    const lines = [line({ unitPrice: 1000 }), line({ listingId: 2, unitPrice: 800, addOnDiscount: 300 })]
    expect(calculateCouponDiscount(rule({ minSpend: 1600 }), lines, 0).error).toBe(`商品需滿 ${formatNtd(1600)}（目前 ${formatNtd(1500)}）`)
    expect(calculateCouponDiscount(rule({ discountType: CouponDiscountType.百分比折扣, discountValue: 10 }), lines, 0).data?.discount).toBe(150)
    expect(getCouponLineShares(rule({ discountValue: 150 }), lines, 150)).toEqual([100, 50])
  })
})

describe('折抵分攤', () => {
  it('依金額比例分攤，合計剛好等於折抵金額', () => {
    expect(allocateDiscount([600, 400], 100)).toEqual([60, 40])
    const shares = allocateDiscount([333, 333, 334], 100)
    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(100)
    expect(shares).toEqual([33, 33, 34])
  })
  it('不適用的列不分攤，折抵超過總額時以總額為上限', () => {
    expect(allocateDiscount([0, 500], 100)).toEqual([0, 100])
    expect(allocateDiscount([100, 0], 500)).toEqual([100, 0])
    expect(allocateDiscount([0, 0], 100)).toEqual([0, 0])
  })
  it('免運不分攤到商品，金額類只分攤到適用範圍內的商品', () => {
    const lines = [line({ unitPrice: 600 }), line({ listingId: 2, unitPrice: 400, theme: '戰車' })]
    expect(getCouponLineShares(rule({ discountType: CouponDiscountType.免運費 }), lines, 60)).toEqual([0, 0])
    expect(getCouponLineShares(rule({ scope: { ...EMPTY_COUPON_SCOPE, themes: ['鋼彈'] } }), lines, 100)).toEqual([100, 0])
    expect(getCouponLineShares(rule(), lines, 100)).toEqual([60, 40])
  })
  it('賣出價為扣掉分攤後的每件平均價', () => {
    expect(getDiscountedUnitPrice(600, 1, 60)).toBe(540)
    expect(getDiscountedUnitPrice(500, 3, 100)).toBe(466.67)
    expect(getDiscountedUnitPrice(500, 2, 0)).toBe(500)
  })
})

describe('期間與次數', () => {
  const now = new Date('2027-01-10T00:00:00Z')
  it('停用、未開始、已過期、用完、每人次數用完都不能用', () => {
    expect(getCouponLimitError(limits, 0, now)).toBeNull()
    expect(getCouponLimitError({ ...limits, isActive: false }, 0, now)).toBe('這張優惠券已停用')
    expect(getCouponLimitError({ ...limits, startsAt: '2027-01-11T00:00:00Z' }, 0, now)).toBe('這張優惠券還沒開始')
    expect(getCouponLimitError({ ...limits, endsAt: '2027-01-10T00:00:00Z' }, 0, now)).toBe('這張優惠券已過期')
    expect(getCouponLimitError({ ...limits, totalLimit: 5, usedCount: 5 }, 0, now)).toBe('這張優惠券已被領用完畢')
    expect(getCouponLimitError({ ...limits, perUserLimit: 1 }, 1, now)).toContain('每人限用 1 次')
  })

  it('發放：還沒開始的一般券可以先發，只送模幣的要到開始日；停用、過期、用完都不能發，每人次數不影響', () => {
    const later = { ...limits, startsAt: '2027-01-11T00:00:00Z' }
    expect(getCouponGrantError({ ...later, discountType: CouponDiscountType.折抵金額 }, now)).toBeNull()
    expect(getCouponGrantError({ ...later, discountType: CouponDiscountType.只送模幣 }, now)).toBe(COIN_COUPON_NOT_STARTED_ERROR)
    expect(getCouponGrantError({ ...limits, startsAt: '2027-01-09T00:00:00Z', discountType: CouponDiscountType.只送模幣 }, now)).toBeNull()
    expect(getCouponGrantError({ ...later, isActive: false, discountType: CouponDiscountType.只送模幣 }, now)).toBe('這張優惠券已停用')
    expect(getCouponGrantError({ ...limits, totalLimit: 5, usedCount: 5, discountType: CouponDiscountType.折抵金額 }, now)).toBe('這張優惠券已被領用完畢')
    expect(getCouponGrantError({ ...limits, perUserLimit: 1, discountType: CouponDiscountType.折抵金額 }, now)).toBeNull()
  })
})

describe('顯示文字', () => {
  it('折扣方式', () => {
    expect(describeCouponRule(rule())).toBe(`折 ${formatNtd(100)}`)
    expect(describeCouponRule(rule({ discountType: CouponDiscountType.百分比折扣, discountValue: 10, maxDiscount: 300 }))).toBe('打 9 折')
    expect(describeCouponRule(rule({ discountType: CouponDiscountType.免運費 }))).toBe('免運費')
    expect(formatPercentOff(15)).toBe('85 折')
    expect(describeCouponRule(rule({ discountType: CouponDiscountType.只送模幣, discountValue: 0, coinBonus: 50 }))).toBe(`送 ${formatCoins(50)}`)
  })
  it('加碼送模幣列在條件裡，只送模幣的券說明怎麼領、不列每人限用', () => {
    expect(describeCouponConditions({ ...rule({ coinBonus: 20 }), perUserLimit: null, totalLimit: null })).toEqual([`另送 ${formatCoins(20)}（訂單完成後入帳）`])
    const coinOnly = { ...rule({ discountType: CouponDiscountType.只送模幣, discountValue: 0, coinBonus: 50 }), perUserLimit: 1, totalLimit: 100 }
    expect(describeCouponConditions({ ...coinOnly, distribution: CouponDistribution.優惠碼 })).toEqual(['在「優惠券與模幣」輸入代碼領取', '限量 100 張'])
    expect(describeCouponConditions({ ...coinOnly, distribution: CouponDistribution.會員專屬 })).toEqual(['發放時直接存入模幣', '限量 100 張'])
  })
  it('使用條件', () => {
    const conditions = describeCouponConditions({ ...rule({ minSpend: 1000, scope: { ...EMPTY_COUPON_SCOPE, brands: ['萬代_BANDAI'] } }), perUserLimit: 1, totalLimit: 20 })
    expect(conditions).toEqual([`適用商品滿 ${formatNtd(1000)}`, '限品牌：萬代_BANDAI', '每人限用 1 次', '限量 20 張'])
  })
  it('百分比折扣的折抵上限列在條件最前面，其他折扣方式不列', () => {
    const percent = describeCouponConditions({ ...rule({ discountType: CouponDiscountType.百分比折扣, discountValue: 10, maxDiscount: 300, minSpend: 500 }), perUserLimit: null, totalLimit: null })
    expect(percent).toEqual([`最多折 ${formatNtd(300)}`, `商品滿 ${formatNtd(500)}`])
    const amount = describeCouponConditions({ ...rule({ maxDiscount: 300 }), perUserLimit: null, totalLimit: null })
    expect(amount).not.toContain(`最多折 ${formatNtd(300)}`)
  })
})

describe('站長新增優惠券的欄位檢查', () => {
  const valid = {
    name: '新年活動', title: '新年折百', description: '', distribution: CouponDistribution.優惠碼, code: 'newyear2027',
    discountType: CouponDiscountType.折抵金額, discountValue: 100, minSpend: '', startsAt: '', endsAt: '', totalLimit: '', perUserLimit: 1,
    scope: { brands: ['萬代_BANDAI'], types: ['科幻'], statuses: [ModelStatus.完成品] },
  }
  it('合法時轉型並補預設值', () => {
    const result = parseCouponInput(valid)
    expect(result.error).toBeUndefined()
    expect(result.data).toMatchObject({ code: 'NEWYEAR2027', minSpend: 0, totalLimit: null, perUserLimit: 1, promote: true, isActive: true })
    expect(result.data?.scope).toEqual({ listingIds: [], brands: ['萬代_BANDAI'], types: ['科幻'], scales: [], themes: [], statuses: [ModelStatus.完成品] })
  })
  it('非優惠碼類型不留代碼，會員專屬券不宣傳', () => {
    const result = parseCouponInput({ ...valid, distribution: CouponDistribution.會員專屬, promote: true })
    expect(result.data).toMatchObject({ code: null, promote: false })
  })
  it('擋掉不合法的值', () => {
    expect(parseCouponInput({ ...valid, code: 'abc' }).error).toBeDefined()
    expect(parseCouponInput({ ...valid, discountType: CouponDiscountType.百分比折扣, discountValue: 100 }).error).toBeDefined()
    expect(parseCouponInput({ ...valid, discountValue: 0 }).error).toBeDefined()
    expect(parseCouponInput({ ...valid, startsAt: '2027-02-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' }).error).toBe('結束時間要晚於開始時間')
    expect(parseCouponInput({ ...valid, scope: { types: ['不存在的類型'] } }).error).toBeDefined()
    expect(parseCouponInput({ ...valid, scope: { statuses: [ModelStatus.已賣出] } }).error).toBeDefined()
    expect(parseCouponInput({ ...valid, name: '' }).error).toBeDefined()
  })
  it('加碼送模幣：空白為 0，不能是負數或小數', () => {
    expect(parseCouponInput(valid).data?.coinBonus).toBe(0)
    expect(parseCouponInput({ ...valid, coinBonus: '30' }).data?.coinBonus).toBe(30)
    expect(parseCouponInput({ ...valid, coinBonus: -1 }).error).toBeDefined()
    expect(parseCouponInput({ ...valid, coinBonus: 1.5 }).error).toBeDefined()
  })
  it('只送模幣：要填枚數、不能自動套用，清掉折扣數值、最低消費與範圍，每人限領一次', () => {
    const coinOnly = { ...valid, discountType: CouponDiscountType.只送模幣, discountValue: '', minSpend: 500, perUserLimit: 3, coinBonus: 50 }
    const result = parseCouponInput(coinOnly)
    expect(result.error).toBeUndefined()
    expect(result.data).toMatchObject({ discountValue: 0, minSpend: 0, perUserLimit: 1, coinBonus: 50, scope: EMPTY_COUPON_SCOPE })
    expect(parseCouponInput({ ...coinOnly, distribution: CouponDistribution.會員專屬 }).error).toBeUndefined()
    expect(parseCouponInput({ ...coinOnly, coinBonus: '' }).error).toBeDefined()
    expect(parseCouponInput({ ...coinOnly, distribution: CouponDistribution.自動套用 }).error).toBeDefined()
  })
  it('免運費不需要折扣數值', () => {
    expect(parseCouponInput({ ...valid, discountType: CouponDiscountType.免運費, discountValue: '' }).data?.discountValue).toBe(0)
  })
})

describe('發券 Email', () => {
  it('分隔、去重、轉小寫', () => {
    expect(parseGrantEmails('A@Example.com, b@example.com\na@example.com').data).toEqual(['a@example.com', 'b@example.com'])
    expect(parseGrantEmails('').data).toEqual([])
  })
  it('格式不符或太多時回傳錯誤', () => {
    expect(parseGrantEmails('not-an-email').error).toBeDefined()
    const many = Array.from({ length: COUPON_GRANT_EMAILS_MAX + 1 }, (_, index) => `u${index}@example.com`)
    expect(parseGrantEmails(many).error).toBeDefined()
  })
})

describe('站長表單的期間', () => {
  it('開始日從當天 00:00、結束日用到當天結束', () => {
    const { startsAt, endsAt } = toCouponPeriod(new Date(2026, 0, 5, 15), new Date(2026, 0, 10, 8))
    expect(startsAt).toBe(new Date(2026, 0, 5).toISOString())
    expect(endsAt).toBe(new Date(2026, 0, 11).toISOString())
    const back = fromCouponPeriod(startsAt, endsAt)
    expect(back.startDate?.getDate()).toBe(5)
    expect(back.endDate?.getDate()).toBe(10)
  })
  it('沒填就是不限', () => {
    expect(toCouponPeriod(null, null)).toEqual({ startsAt: null, endsAt: null })
    expect(fromCouponPeriod(null, null)).toEqual({ startDate: null, endDate: null })
  })
  it('後台列表的期間文字：沒填的一端顯示即日起或不限', () => {
    const { startsAt, endsAt } = toCouponPeriod(new Date(2026, 0, 5), new Date(2026, 0, 10))
    const format = (date: Date) => `${date.getMonth() + 1}/${date.getDate()}`
    expect(formatPeriodText(startsAt, endsAt, format)).toBe('1/5 ～ 1/10')
    expect(formatPeriodText(null, endsAt, format)).toBe('即日起 ～ 1/10')
    expect(formatPeriodText(startsAt, null, format)).toBe('1/5 ～ 不限')
    expect(formatPeriodText(null, null, format)).toBe('不限')
  })
})

describe('站長後台狀態', () => {
  const base = { isActive: true, startsAt: null, endsAt: null, totalLimit: null, perUserLimit: null, usedCount: 0 }
  const now = new Date('2026-06-01T00:00:00Z')
  it('依停用、結束、用完、尚未開始判斷', () => {
    expect(getAdminCouponStatus(base, now)).toEqual({ label: '進行中', active: true })
    expect(getAdminCouponStatus({ ...base, isActive: false }, now).label).toBe('已停用')
    expect(getAdminCouponStatus({ ...base, endsAt: '2026-05-01T00:00:00Z' }, now).label).toBe('已結束')
    expect(getAdminCouponStatus({ ...base, totalLimit: 3, usedCount: 3 }, now).label).toBe('已用完')
    expect(getAdminCouponStatus({ ...base, startsAt: '2026-07-01T00:00:00Z' }, now).label).toBe('尚未開始')
  })
})

describe('結帳試算的商品明細', () => {
  function row(overrides: Partial<CouponListingRow> = {}): CouponListingRow {
    return {
      id: 1, price: 1000, status: ListingStatus.上架中, quantity: 2, reserved: 0,
      model: { brand: '萬代_BANDAI', type: '科幻', scale: '1:144', theme: '鋼彈' },
      purchaseInfo: { status: ModelStatus.未組裝, amount: 2 },
      ...overrides,
    }
  }

  it('買得到的商品轉成折扣明細', () => {
    expect(getPurchasableCouponLines([{ listingId: 1, quantity: 2 }], [row()])).toEqual([
      { listingId: 1, unitPrice: 1000, quantity: 2, addOnDiscount: 0, brand: '萬代_BANDAI', type: '科幻', scale: '1:144', theme: '鋼彈', status: ModelStatus.未組裝 },
    ])
  })

  it('查不到、已下架、售完或購買紀錄不可上架的略過', () => {
    const listings = [
      row({ id: 1 }),
      row({ id: 2, status: ListingStatus.已下架 }),
      row({ id: 3, reserved: 2 }),
      row({ id: 4, purchaseInfo: { status: ModelStatus.已賣出, amount: 2 } }),
      row({ id: 5, purchaseInfo: { status: ModelStatus.未組裝, amount: 0 } }),
    ]
    const items = [1, 2, 3, 4, 5, 6].map(listingId => ({ listingId, quantity: 1 }))
    expect(getPurchasableCouponLines(items, listings).map(line => line.listingId)).toEqual([1])
  })
})

describe('湊單進度', () => {
  it('還沒達最低消費時回傳差多少，達到或沒有最低消費時回傳 null', () => {
    expect(buildSpendProgress(1000, 288, true)).toEqual({ minSpend: 1000, current: 288, shortfall: 712, scopeAll: true })
    expect(buildSpendProgress(1000, 1000, true)).toBeNull()
    expect(buildSpendProgress(0, 100, true)).toBeNull()
  })
  it('只算適用範圍內的商品，加購少收的部分不計', () => {
    const lines = [line({ unitPrice: 1000, addOnDiscount: 200 }), line({ listingId: 2, unitPrice: 800, theme: '戰車' })]
    expect(getCouponSpendProgress(rule({ minSpend: 1500, scope: { ...EMPTY_COUPON_SCOPE, themes: ['鋼彈'] } }), lines))
      .toEqual({ minSpend: 1500, current: 800, shortfall: 700, scopeAll: false })
    expect(getCouponSpendProgress(rule({ minSpend: 2000 }), lines)).toEqual({ minSpend: 2000, current: 1600, shortfall: 400, scopeAll: true })
  })
  it('購物車沒有適用商品時不算湊單進度', () => {
    expect(getCouponSpendProgress(rule({ minSpend: 1500, scope: { ...EMPTY_COUPON_SCOPE, themes: ['艦艇'] } }), [line()])).toBeNull()
  })
  it('只留有進度的，差最少的排前面', () => {
    const progress = (shortfall: number) => ({ minSpend: 1000, current: 1000 - shortfall, shortfall, scopeAll: true })
    const sorted = sortBySpendShortfall([{ title: 'A', progress: progress(500) }, { title: 'B' }, { title: 'C', progress: progress(100) }])
    expect(sorted.map(item => item.title)).toEqual(['C', 'A'])
  })
})

describe('發券結果提示', () => {
    it('只列出有發生的情況', () => {
        expect(formatGrantResultMessage({ granted: 3, skipped: 0, unavailableUsers: 0 })).toBe('已發放給 3 位會員')
        expect(formatGrantResultMessage({ granted: 1, skipped: 2, unavailableUsers: 1 })).toBe('已發放給 1 位會員，2 位先前已發放，1 位因帳號已刪除或 Email 未驗證而略過')
    })
})

describe('countUsableMyCoupons', () => {
  const coupon = (usable: boolean) => ({ usable }) as Parameters<typeof countUsableMyCoupons>[0]['member'][number]
  it('會員專屬券與全站優惠裡可以用的加總', () => {
    expect(countUsableMyCoupons({ member: [coupon(true), coupon(false)], sitewide: [coupon(true), coupon(true)] })).toBe(3)
    expect(countUsableMyCoupons({ member: [], sitewide: [coupon(false)] })).toBe(0)
  })
})
