import { describe, expect, it } from 'vitest'
import {
  buildTaggedShareUrl,
  getListingStatsLink,
  hasCartWithoutOrder,
  isCustomSource,
  classifyPagePath,
  classifySource,
  getSourceLabel,
  readSourceInput,
  fillDailySeries,
  getChangePercent,
  getPreviousRange,
  getRatePercent,
  getNiceAxisMax,
  getTaipeiDateKey,
  getViewItemFromPath,
  isBotUserAgent,
  isTrackablePath,
  parseCartAddBody,
  parseNumberOption,
  parsePageKey,
  parseViewBody,
  shiftDateKey,
  TREND_DAY_OPTIONS,
} from '~/utils/pageView'

describe('getTaipeiDateKey', () => {
  it('以台灣時間切日', () => {
    expect(getTaipeiDateKey(new Date('2026-12-30T15:59:59Z'))).toBe('2026-12-30')
    expect(getTaipeiDateKey(new Date('2026-12-30T16:00:00Z'))).toBe('2026-12-31')
  })
})

describe('shiftDateKey', () => {
  it('跨月、跨年加減天數', () => {
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('isTrackablePath', () => {
  it('前台公開頁面要計次', () => {
    expect(isTrackablePath('/')).toBe(true)
    expect(isTrackablePath('/shop')).toBe(true)
    expect(isTrackablePath('/shop/12')).toBe(true)
    expect(isTrackablePath('/Gallery/3')).toBe(true)
    expect(isTrackablePath('/creator/abc')).toBe(true)
  })
  it('後台、會員、購物車與登入頁面不計次（不分大小寫）', () => {
    expect(isTrackablePath('/User/MyModel/Shop')).toBe(false)
    expect(isTrackablePath('/user/mymodel')).toBe(false)
    expect(isTrackablePath('/User/WishList')).toBe(false)
    expect(isTrackablePath('/User/Orders')).toBe(false)
    expect(isTrackablePath('/shop/cart')).toBe(false)
    expect(isTrackablePath('/shop/cart/')).toBe(false)
    expect(isTrackablePath('/shop/checkout')).toBe(false)
    expect(isTrackablePath('/shop/order/5')).toBe(false)
    expect(isTrackablePath('/login')).toBe(false)
    expect(isTrackablePath('/signUp')).toBe(false)
  })
})

describe('getViewItemFromPath', () => {
  it('商品頁與作品展示頁對應單項', () => {
    expect(getViewItemFromPath('/shop/12')).toEqual({ kind: 'listing', id: 12 })
    expect(getViewItemFromPath('/Gallery/3/')).toEqual({ kind: 'model', id: 3 })
    expect(getViewItemFromPath('/gallery/3')).toEqual({ kind: 'model', id: 3 })
  })
  it('其他頁面或不合法 id 回傳 null', () => {
    expect(getViewItemFromPath('/shop')).toBeNull()
    expect(getViewItemFromPath('/shop/cart')).toBeNull()
    expect(getViewItemFromPath('/shop/0')).toBeNull()
    expect(getViewItemFromPath('/Gallery/abc')).toBeNull()
  })
})

describe('isBotUserAgent', () => {
  it('擋掉爬蟲與沒有 User-Agent 的請求', () => {
    expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true)
    expect(isBotUserAgent('Mozilla/5.0 HeadlessChrome/120.0')).toBe(true)
    expect(isBotUserAgent('facebookexternalhit/1.1')).toBe(true)
    expect(isBotUserAgent('curl/8.0')).toBe(true)
    expect(isBotUserAgent('')).toBe(true)
    expect(isBotUserAgent(undefined)).toBe(true)
  })
  it('一般瀏覽器要計次', () => {
    expect(isBotUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe(false)
    expect(isBotUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36')).toBe(false)
  })
})

describe('parseViewBody', () => {
  const visitorId = '123e4567-e89b-12d3-a456-426614174000'
  it('由路徑判斷單項與頁面類型', () => {
    expect(parseViewBody({ visitorId, path: '/shop/5' })).toEqual({ visitorId, item: { kind: 'listing', id: 5 }, page: { type: 'listing' }, source: null })
    expect(parseViewBody({ visitorId, path: '/Gallery/7' })).toEqual({ visitorId, item: { kind: 'model', id: 7 }, page: { type: 'gallery' }, source: null })
    expect(parseViewBody({ visitorId, path: '/' })).toEqual({ visitorId, item: null, page: { type: 'home' }, source: null })
  })
  it('路徑缺少或不合法時只算其他頁面', () => {
    expect(parseViewBody({ visitorId })).toEqual({ visitorId, item: null, page: { type: 'other' }, source: null })
    expect(parseViewBody({ visitorId, path: '//evil.com/shop/5' })).toEqual({ visitorId, item: null, page: { type: 'other' }, source: null })
    expect(parseViewBody({ visitorId, path: '/' + 'a'.repeat(400) })).toEqual({ visitorId, item: null, page: { type: 'other' }, source: null })
  })
  it('帶來源時歸類到訪來源', () => {
    expect(parseViewBody({ visitorId, path: '/', source: { referrerHost: 'www.google.com' } })?.source).toBe('google')
    expect(parseViewBody({ visitorId, path: '/', source: {} })?.source).toBe('direct')
  })
  it('拒絕不合法的訪客代碼', () => {
    expect(parseViewBody(null)).toBeNull()
    expect(parseViewBody({ visitorId: 'short', path: '/' })).toBeNull()
    expect(parseViewBody({ visitorId: `${visitorId}'; DROP`, path: '/' })).toBeNull()
  })
})

describe('classifyPagePath', () => {
  it('依頁面類型分類', () => {
    expect(classifyPagePath('/')).toEqual({ type: 'home' })
    expect(classifyPagePath('/shop/')).toEqual({ type: 'shop' })
    expect(classifyPagePath('/shop/3')).toEqual({ type: 'listing' })
    expect(classifyPagePath('/Gallery/3')).toEqual({ type: 'gallery' })
    expect(classifyPagePath('/creator')).toEqual({ type: 'creators' })
    expect(classifyPagePath('/creator/Hong-mz')).toEqual({ type: 'creator', creatorSlug: 'hong-mz' })
    expect(classifyPagePath('/creator/bad_slug')).toEqual({ type: 'other' })
    expect(classifyPagePath('/privacy')).toEqual({ type: 'other' })
  })
})

describe('parsePageKey', () => {
  it('解析資料庫的頁面代碼', () => {
    expect(parsePageKey('home')).toEqual({ type: 'home' })
    expect(parsePageKey('creator:12')).toEqual({ type: 'creator', creatorId: 12 })
    expect(parsePageKey('creator')).toBeNull()
    expect(parsePageKey('creator:0')).toBeNull()
    expect(parsePageKey('toString')).toBeNull()
  })
})

describe('parseCartAddBody', () => {
  const visitorId = '123e4567-e89b-12d3-a456-426614174000'
  it('只接受合法的訪客代碼與商品 id', () => {
    expect(parseCartAddBody({ visitorId, listingId: 5 })).toEqual({ visitorId, listingId: 5 })
    expect(parseCartAddBody({ visitorId, listingId: 'x' })).toBeNull()
    expect(parseCartAddBody({ visitorId: 'bad', listingId: 5 })).toBeNull()
    expect(parseCartAddBody('x')).toBeNull()
  })
})

describe('getChangePercent / getRatePercent / getPreviousRange', () => {
  it('增減百分比，前期為 0 回傳 null', () => {
    expect(getChangePercent(120, 100)).toBe(20)
    expect(getChangePercent(50, 100)).toBe(-50)
    expect(getChangePercent(5, 0)).toBeNull()
  })
  it('轉換率取小數一位，分母為 0 回傳 null', () => {
    expect(getRatePercent(1, 3)).toBe(33.3)
    expect(getRatePercent(1, 0)).toBeNull()
  })
  it('前一段同長度期間', () => {
    expect(getPreviousRange('2026-12-30', 7)).toEqual({ start: '2026-12-17', end: '2026-12-23' })
  })
})

describe('fillDailySeries', () => {
  it('補成連續天數，沒有資料的日子補 0', () => {
    const rows = [{ day: '2026-12-29', views: 5, visitors: 2 }, { day: '2026-12-31', views: 3, visitors: 1 }]
    expect(fillDailySeries(rows, '2026-12-31', 4)).toEqual([
      { day: '2026-12-28', views: 0, visitors: 0 },
      { day: '2026-12-29', views: 5, visitors: 2 },
      { day: '2026-12-30', views: 0, visitors: 0 },
      { day: '2026-12-31', views: 3, visitors: 1 },
    ])
  })
})

describe('getNiceAxisMax', () => {
  it('取整齊的上限，最小 5', () => {
    expect(getNiceAxisMax(0)).toBe(5)
    expect(getNiceAxisMax(3)).toBe(5)
    expect(getNiceAxisMax(7)).toBe(10)
    expect(getNiceAxisMax(10)).toBe(10)
    expect(getNiceAxisMax(11)).toBe(20)
    expect(getNiceAxisMax(230)).toBe(250)
    expect(getNiceAxisMax(1000)).toBe(1000)
  })
})

describe('parseNumberOption', () => {
  it('只接受清單內的數字', () => {
    expect(parseNumberOption('7', TREND_DAY_OPTIONS, 30)).toBe(7)
    expect(parseNumberOption(90, TREND_DAY_OPTIONS, 30)).toBe(90)
    expect(parseNumberOption('8', TREND_DAY_OPTIONS, 30)).toBe(30)
    expect(parseNumberOption(undefined, TREND_DAY_OPTIONS, 30)).toBe(30)
  })
})

describe('訪客來源', () => {
  it('readSourceInput 只收合法的標記與網域', () => {
    expect(readSourceInput({ utm: 'LINE', referrerHost: 'www.Google.com' })).toEqual({ utm: 'line', referrerHost: 'www.google.com' })
    expect(readSourceInput({ utm: 'a b', referrerHost: 'http://x.com/path' })).toEqual({})
    expect(readSourceInput({ referrerHost: 'localhost' })).toEqual({})
    expect(readSourceInput(null)).toBeNull()
  })
  it('classifySource 標記優先，其次依網域', () => {
    expect(classifySource({ utm: 'fb', referrerHost: 'www.google.com' })).toBe('facebook')
    expect(classifySource({ utm: 'newsletter' })).toBe('utm:newsletter')
    expect(classifySource({ referrerHost: 'www.google.com.tw' })).toBe('google')
    expect(classifySource({ referrerHost: 'tw.search.yahoo.com' })).toBe('search')
    expect(classifySource({ referrerHost: 'shopee.tw' })).toBe('shopee')
    expect(classifySource({ referrerHost: 'l.facebook.com' })).toBe('facebook')
    expect(classifySource({ referrerHost: 'l.instagram.com' })).toBe('instagram')
    expect(classifySource({ referrerHost: 'www.threads.net' })).toBe('threads')
    expect(classifySource({ referrerHost: 'm.youtube.com' })).toBe('youtube')
    expect(classifySource({ referrerHost: 'www.ptt.cc' })).toBe('site:ptt.cc')
    expect(classifySource({ referrerHost: 'notgoogle.com' })).toBe('site:notgoogle.com')
    expect(classifySource({})).toBe('direct')
  })
  it('getSourceLabel', () => {
    expect(getSourceLabel('google')).toBe('Google 搜尋')
    expect(getSourceLabel('site:ptt.cc')).toBe('其他網站：ptt.cc')
    expect(getSourceLabel('utm:newsletter')).toBe('連結標記：newsletter')
  })
})

describe('buildTaggedShareUrl', () => {
  it('加上或換掉 utm_source，保留其他參數', () => {
    expect(buildTaggedShareUrl('https://example.com/shop/5', 'line')).toBe('https://example.com/shop/5?utm_source=line')
    expect(buildTaggedShareUrl(' https://example.com/?brand=a&utm_source=fb ', 'line')).toBe('https://example.com/?brand=a&utm_source=line')
    expect(buildTaggedShareUrl('javascript:alert(1)', 'line')).toBeNull()
    expect(buildTaggedShareUrl('不是網址', 'line')).toBeNull()
  })
})

describe('後台顯示共用', () => {
  it('hasCartWithoutOrder', () => {
    expect(hasCartWithoutOrder({ carts: 2, orders: 0 })).toBe(true)
    expect(hasCartWithoutOrder({ carts: 2, orders: 1 })).toBe(false)
    expect(hasCartWithoutOrder({ carts: 0, orders: 0 })).toBe(false)
    expect(hasCartWithoutOrder({})).toBe(false)
  })
  it('getListingStatsLink 上架中連前台，其餘連後台模型頁', () => {
    expect(getListingStatsLink({ id: 5, status: 0, modelId: 3 })).toBe('/shop/5')
    expect(getListingStatsLink({ id: 5, status: 2, modelId: 3 })).toBe('/User/MyModel/ModelDetail-3')
  })
  it('isCustomSource', () => {
    expect(isCustomSource('site:ptt.cc')).toBe(true)
    expect(isCustomSource('utm:abc')).toBe(true)
    expect(isCustomSource('google')).toBe(false)
  })
})
