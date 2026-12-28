import { describe, expect, it } from 'vitest'
import type { AddOnOffer } from '~/types/addOn'
import {
  ADD_ON_RULES, calculateAddOnPricing, describeAddOnOffer, formatAddOnEndDate, getAddOnLineAmount, getAddOnLostNotices, getAddOnOffersForMain,
  getAdminAddOnStatus, isAddOnOfferActive, parseAddOnPromotionInput,
  ADD_ON_ENDING_DAYS, ADD_ON_LOW_STOCK, getAddOnEndingHint, getAddOnOffersForItem, getAddOnStockHint, getCartAddOnSuggestions, getListingAddOnBadge,
} from '~/utils/addOn'
import { formatNtd } from '~/utils/coupon'

const NOW = new Date('2027-01-10T12:00:00.000Z')

function offer(overrides: Partial<AddOnOffer> = {}): AddOnOffer {
  return {
    id: 1,
    title: '加購專區',
    description: '',
    startsAt: null,
    endsAt: null,
    minMainAmount: 0,
    mainListingIds: [1],
    items: [{ listingId: 2, price: 500, limitPerMain: 1 }],
    ...overrides,
  }
}
const line = (listingId: number, price: number, quantity = 1) => ({ listingId, price, quantity })
const pick = (result: ReturnType<typeof calculateAddOnPricing>, listingId: number) => result.lines.find(entry => entry.listingId === listingId)!

describe('isAddOnOfferActive / getAdminAddOnStatus', () => {
  it('啟用、已開始、未結束才算進行中，結束時間不含', () => {
    expect(isAddOnOfferActive({ startsAt: null, endsAt: null }, NOW)).toBe(true)
    expect(isAddOnOfferActive({ isActive: false, startsAt: null, endsAt: null }, NOW)).toBe(false)
    expect(isAddOnOfferActive({ startsAt: '2027-01-11T00:00:00.000Z', endsAt: null }, NOW)).toBe(false)
    expect(isAddOnOfferActive({ startsAt: null, endsAt: NOW.toISOString() }, NOW)).toBe(false)
    expect(getAdminAddOnStatus({ isActive: true, startsAt: '2027-02-01T00:00:00.000Z', endsAt: null }, NOW)).toEqual({ label: '尚未開始', active: false })
    expect(getAdminAddOnStatus({ isActive: true, startsAt: null, endsAt: '2027-01-01T00:00:00.000Z' }, NOW)).toEqual({ label: '已結束', active: false })
    expect(getAdminAddOnStatus({ isActive: false, startsAt: null, endsAt: null }, NOW).label).toBe('已停用')
  })
})

describe('calculateAddOnPricing', () => {
  it('購物車同時有活動商品與加購品才用加購價', () => {
    const result = calculateAddOnPricing([line(1, 1000), line(2, 800)], [offer()], NOW)
    expect(pick(result, 2)).toEqual({ listingId: 2, quantity: 1, addOnQuantity: 1, addOnDiscount: 300, parts: [{ promotionId: 1, title: '加購專區', price: 500, quantity: 1 }] })
    expect(pick(result, 1).addOnQuantity).toBe(0)
    expect(result.totalDiscount).toBe(300)
    expect(calculateAddOnPricing([line(2, 800)], [offer()], NOW).totalDiscount).toBe(0)
  })

  it('每件活動商品可加購 limitPerMain 件，超過的照原價', () => {
    const offers = [offer({ items: [{ listingId: 2, price: 500, limitPerMain: 2 }] })]
    expect(pick(calculateAddOnPricing([line(1, 1000), line(2, 800, 5)], offers, NOW), 2).addOnQuantity).toBe(2)
    expect(pick(calculateAddOnPricing([line(1, 1000, 2), line(2, 800, 5)], offers, NOW), 2)).toMatchObject({ addOnQuantity: 4, addOnDiscount: 1200 })
  })

  it('活動商品原價小計未達最低金額時不能加購，並回報還差多少', () => {
    const offers = [offer({ minMainAmount: 1500 })]
    const result = calculateAddOnPricing([line(1, 1000), line(2, 800)], offers, NOW)
    expect(result.totalDiscount).toBe(0)
    expect(result.offers).toEqual([{ id: 1, mainCount: 1, mainAmount: 1000, unlocked: false, shortfall: 500 }])
    expect(calculateAddOnPricing([line(1, 1000, 2), line(2, 800)], offers, NOW).totalDiscount).toBe(300)
  })

  it('活動不在期間內、加購價不低於售價、同活動裡又是活動商品的加購品都略過', () => {
    expect(calculateAddOnPricing([line(1, 1000), line(2, 800)], [offer({ endsAt: '2027-01-01T00:00:00.000Z' })], NOW).totalDiscount).toBe(0)
    expect(calculateAddOnPricing([line(1, 1000), line(2, 500)], [offer()], NOW).totalDiscount).toBe(0)
    expect(calculateAddOnPricing([line(1, 1000), line(2, 800)], [offer({ mainListingIds: [1, 2] })], NOW).totalDiscount).toBe(0)
  })

  it('同一個加購品在多個活動：上限合計，便宜的加購價先用', () => {
    const offers = [
      offer({ id: 1, title: 'A 活動', mainListingIds: [1], items: [{ listingId: 3, price: 600, limitPerMain: 1 }] }),
      offer({ id: 2, title: 'B 活動', mainListingIds: [2], items: [{ listingId: 3, price: 500, limitPerMain: 1 }] }),
    ]
    const result = calculateAddOnPricing([line(1, 1000), line(2, 1000), line(3, 800, 3)], offers, NOW)
    expect(pick(result, 3)).toEqual({
      listingId: 3,
      quantity: 3,
      addOnQuantity: 2,
      addOnDiscount: 300 + 200,
      parts: [{ promotionId: 2, title: 'B 活動', price: 500, quantity: 1 }, { promotionId: 1, title: 'A 活動', price: 600, quantity: 1 }],
    })
  })

  it('以加購價買的件數不算活動商品，不會連鎖觸發其他活動', () => {
    // 1 → 2 可加購、2 → 3 可加購；2 只有 1 件，當加購品省 300、當活動商品讓 3 省 100，取省最多的
    const offers = [
      offer({ id: 1, mainListingIds: [1], items: [{ listingId: 2, price: 500, limitPerMain: 1 }] }),
      offer({ id: 2, mainListingIds: [2], items: [{ listingId: 3, price: 700, limitPerMain: 1 }] }),
    ]
    const result = calculateAddOnPricing([line(1, 1000), line(2, 800), line(3, 800)], offers, NOW)
    expect(pick(result, 2).addOnQuantity).toBe(1)
    expect(pick(result, 3).addOnQuantity).toBe(0)
    expect(result.totalDiscount).toBe(300)
  })

  it('同時是活動商品與加購品時，取對買家最划算的件數分配', () => {
    // 2 有 2 件：1 件當加購品（省 300），另 1 件當活動商品讓 3 用加購價（省 400），合計 700
    const offers = [
      offer({ id: 1, mainListingIds: [1], items: [{ listingId: 2, price: 500, limitPerMain: 1 }] }),
      offer({ id: 2, mainListingIds: [2], items: [{ listingId: 3, price: 400, limitPerMain: 1 }] }),
    ]
    const result = calculateAddOnPricing([line(1, 1000), line(2, 800, 2), line(3, 800)], offers, NOW)
    expect(pick(result, 2).addOnQuantity).toBe(1)
    expect(pick(result, 3).addOnQuantity).toBe(1)
    expect(result.totalDiscount).toBe(700)
  })
})

describe('getAddOnLineAmount / getAddOnOffersForMain / getAddOnLostNotices', () => {
  it('一列實收金額扣掉加購少收的部分', () => {
    expect(getAddOnLineAmount({ unitPrice: 800, quantity: 2, addOnDiscount: 300 })).toBe(1300)
    expect(getAddOnLineAmount({ unitPrice: 800, quantity: 2 })).toBe(1600)
  })

  it('只列出這個商品是活動商品的進行中活動', () => {
    const offers = [offer({ id: 1 }), offer({ id: 2, mainListingIds: [9] }), offer({ id: 3, isActive: false } as never)]
    expect(getAddOnOffersForMain(offers, 1, NOW).map(entry => entry.id)).toEqual([1])
  })

  it('移除活動商品後提示哪些加購品恢復原價', () => {
    const before = calculateAddOnPricing([line(1, 1000), line(2, 800)], [offer()], NOW)
    const after = calculateAddOnPricing([line(2, 800)], [offer()], NOW)
    expect(getAddOnLostNotices(before, after, () => '鋼彈')).toEqual(['「鋼彈」已不符合加購條件，1 件恢復原價'])
    expect(getAddOnLostNotices(before, before, () => '鋼彈')).toEqual([])
  })
})

describe('describeAddOnOffer / formatAddOnEndDate', () => {
  it('列出件數、最低金額與結束日，沒設定的不列', () => {
    expect(describeAddOnOffer(offer())).toEqual(['購買任一件活動商品，可用加購價帶走加購品，每件活動商品各限加購 1 件'])
    expect(describeAddOnOffer(offer({
      minMainAmount: 2000,
      endsAt: '2027-01-31T16:00:00.000Z',
      items: [{ listingId: 2, price: 500, limitPerMain: 1 }, { listingId: 3, price: 500, limitPerMain: 2 }],
    }))).toEqual([
      '購買任一件活動商品，可用加購價帶走加購品，可加購件數依各加購品標示',
      `活動商品合計滿 ${formatNtd(2000)} 才能加購`,
      '活動到 1/31',
    ])
  })

  it('結束日以台灣時間顯示（存的是隔天 00:00）', () => {
    expect(formatAddOnEndDate('2027-02-28T16:00:00.000Z')).toBe('2/28')
  })

  it('共通規則每條都有標題與內容', () => {
    expect(ADD_ON_RULES.length).toBeGreaterThan(0)
    expect(ADD_ON_RULES.every(rule => rule.title && rule.text)).toBe(true)
  })
})

describe('parseAddOnPromotionInput', () => {
  const valid = {
    name: '新年加購', title: '新年加購專區', description: '', isActive: true, startsAt: null, endsAt: null, minMainAmount: '',
    mainListingIds: [1, 1, 2], items: [{ listingId: 3, price: '500', limitPerMain: 1 }],
  }

  it('欄位轉型、活動商品去重、最低金額空白為 0', () => {
    expect(parseAddOnPromotionInput(valid).data).toEqual({
      name: '新年加購', title: '新年加購專區', description: '', isActive: true, startsAt: null, endsAt: null, minMainAmount: 0,
      mainListingIds: [1, 2], items: [{ listingId: 3, price: 500, limitPerMain: 1 }],
    })
  })

  it('擋下缺少名稱、沒有活動商品或加購品、重複與同時是活動商品的加購品、金額與件數超出範圍', () => {
    expect(parseAddOnPromotionInput({ ...valid, name: ' ' }).error).toBe('請填寫名稱')
    expect(parseAddOnPromotionInput({ ...valid, mainListingIds: [] }).error).toBe('請選擇至少一個活動商品')
    expect(parseAddOnPromotionInput({ ...valid, items: [] }).error).toBe('請新增至少一個加購品')
    expect(parseAddOnPromotionInput({ ...valid, items: [{ listingId: 3, price: 1, limitPerMain: 1 }, { listingId: 3, price: 1, limitPerMain: 1 }] }).error).toBe('加購品 #3 重複了')
    expect(parseAddOnPromotionInput({ ...valid, items: [{ listingId: 1, price: 1, limitPerMain: 1 }] }).error).toBe('商品 #1 不能同時是活動商品與加購品')
    expect(parseAddOnPromotionInput({ ...valid, items: [{ listingId: 3, price: 0, limitPerMain: 1 }] }).error).toContain('加購價')
    expect(parseAddOnPromotionInput({ ...valid, items: [{ listingId: 3, price: 500, limitPerMain: '' }] }).error).toContain('可加購件數')
    expect(parseAddOnPromotionInput({ ...valid, startsAt: '2027-02-01T00:00:00.000Z', endsAt: '2027-01-01T00:00:00.000Z' }).error).toBe('結束日不能早於開始日')
  })
})

describe('getAddOnStockHint / getAddOnEndingHint', () => {
  it('剩餘件數不超過門檻才提示', () => {
    expect(getAddOnStockHint(ADD_ON_LOW_STOCK)).toBe(`僅剩 ${ADD_ON_LOW_STOCK} 件`)
    expect(getAddOnStockHint(1)).toBe('僅剩 1 件')
    expect(getAddOnStockHint(ADD_ON_LOW_STOCK + 1)).toBeNull()
    expect(getAddOnStockHint(0)).toBeNull()
  })
  it('活動剩不到門檻天數才倒數，剩一天內顯示最後一天', () => {
    const day = 24 * 60 * 60 * 1000
    expect(getAddOnEndingHint(null, NOW)).toBeNull()
    expect(getAddOnEndingHint(new Date(NOW.getTime() + 3 * day), NOW)).toBe('活動剩 3 天')
    expect(getAddOnEndingHint(new Date(NOW.getTime() + 2.5 * day), NOW)).toBe('活動剩 3 天')
    expect(getAddOnEndingHint(new Date(NOW.getTime() + 5 * 60 * 60 * 1000), NOW)).toBe('今天最後一天')
    expect(getAddOnEndingHint(new Date(NOW.getTime() + (ADD_ON_ENDING_DAYS + 1) * day), NOW)).toBeNull()
    expect(getAddOnEndingHint(NOW, NOW)).toBeNull()
  })
})

describe('getAddOnOffersForItem / getListingAddOnBadge', () => {
  const offers = [
    offer({ id: 1, items: [{ listingId: 2, price: 500, limitPerMain: 1 }] }),
    offer({ id: 2, mainListingIds: [3], items: [{ listingId: 2, price: 400, limitPerMain: 1 }] }),
    offer({ id: 3, isActive: false, mainListingIds: [4], items: [{ listingId: 2, price: 100, limitPerMain: 1 }] } as Partial<AddOnOffer>),
    offer({ id: 4, endsAt: '2027-01-01T00:00:00.000Z', mainListingIds: [5], items: [{ listingId: 2, price: 100, limitPerMain: 1 }] }),
  ]
  it('只列進行中活動的加購價', () => {
    expect(getAddOnOffersForItem(offers, 2, NOW).map(entry => entry.offer.id)).toEqual([1, 2])
    expect(getAddOnOffersForItem(offers, 9, NOW)).toEqual([])
  })
  it('活動商品標示可加購，加購品取最低且低於售價的加購價', () => {
    expect(getListingAddOnBadge(offers, { id: 1, price: 1000 }, NOW)).toEqual({ isMain: true, minAddOnPrice: null })
    expect(getListingAddOnBadge(offers, { id: 2, price: 800 }, NOW)).toEqual({ isMain: false, minAddOnPrice: 400 })
    expect(getListingAddOnBadge(offers, { id: 2, price: 450 }, NOW)).toEqual({ isMain: false, minAddOnPrice: 400 })
    expect(getListingAddOnBadge(offers, { id: 2, price: 400 }, NOW)).toEqual({ isMain: false, minAddOnPrice: null })
  })
})

describe('getCartAddOnSuggestions', () => {
  it('已解鎖時列出還能用加購價再加的件數，用完的不列', () => {
    const offers = [offer({ items: [{ listingId: 2, price: 500, limitPerMain: 2 }, { listingId: 3, price: 100, limitPerMain: 1 }] })]
    const pricing = calculateAddOnPricing([line(1, 1000), line(2, 800), line(3, 300)], offers, NOW)
    expect(getCartAddOnSuggestions(pricing, offers, NOW)).toEqual([
      { offerId: 1, unlocked: true, mainAmount: 1000, shortfall: 0, items: [{ item: offers[0].items[0], remaining: 1 }] },
    ])
  })
  it('活動商品件數越多可加購越多', () => {
    const offers = [offer()]
    const pricing = calculateAddOnPricing([line(1, 1000, 3), line(2, 800)], offers, NOW)
    expect(getCartAddOnSuggestions(pricing, offers, NOW)[0].items[0].remaining).toBe(2)
  })
  it('未達最低金額時帶還差多少', () => {
    const offers = [offer({ minMainAmount: 1500 })]
    const pricing = calculateAddOnPricing([line(1, 1000)], offers, NOW)
    expect(getCartAddOnSuggestions(pricing, offers, NOW)).toEqual([
      { offerId: 1, unlocked: false, mainAmount: 1000, shortfall: 500, items: [{ item: offers[0].items[0], remaining: 1 }] },
    ])
  })
  it('購物車沒有活動商品的活動不列', () => {
    const offers = [offer()]
    expect(getCartAddOnSuggestions(calculateAddOnPricing([line(2, 800)], offers, NOW), offers, NOW)).toEqual([])
  })
})

describe('code review 修正', () => {
  it('買家自己減少加購品件數不提示恢復原價，失去活動商品才提示', () => {
    const offers = [offer({ items: [{ listingId: 2, price: 500, limitPerMain: 2 }] })]
    const before = calculateAddOnPricing([line(1, 1000), line(2, 800, 2)], offers, NOW)
    const fewer = calculateAddOnPricing([line(1, 1000), line(2, 800, 1)], offers, NOW)
    expect(getAddOnLostNotices(before, fewer, () => '加購品')).toEqual([])
    const noMain = calculateAddOnPricing([line(2, 800, 1)], offers, NOW)
    expect(getAddOnLostNotices(before, noMain, () => '加購品')).toEqual(['「加購品」已不符合加購條件，1 件恢復原價'])
  })
  it('同時是加購品與活動商品、加購價沒用上時算活動商品，推薦其他活動的加購品', () => {
    const offers = [
      offer({ id: 1, mainListingIds: [1], minMainAmount: 5000, items: [{ listingId: 3, price: 300, limitPerMain: 1 }] }),
      offer({ id: 2, mainListingIds: [3], items: [{ listingId: 4, price: 100, limitPerMain: 1 }] }),
    ]
    const pricing = calculateAddOnPricing([line(1, 1000), line(3, 600)], offers, NOW)
    expect(pick(pricing, 3).addOnQuantity).toBe(0)
    expect(getCartAddOnSuggestions(pricing, offers, NOW).map(entry => entry.offerId)).toEqual([1, 2])
  })
  it('省的金額相同時保留較多活動商品', () => {
    const offers = [offer({ id: 1, mainListingIds: [1], items: [{ listingId: 3, price: 300, limitPerMain: 1 }] }), offer({ id: 2, mainListingIds: [3], items: [{ listingId: 5, price: 100, limitPerMain: 1 }] })]
    //商品 3 有 2 件：只有 1 件能用加購價，另 1 件留著當活動商品
    const pricing = calculateAddOnPricing([line(1, 1000), line(3, 600, 2)], offers, NOW)
    expect(pick(pricing, 3).addOnQuantity).toBe(1)
    expect(pricing.offers.find(entry => entry.id === 2)?.mainCount).toBe(1)
  })
})
