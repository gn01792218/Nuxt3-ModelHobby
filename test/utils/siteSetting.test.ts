import { describe, expect, it } from 'vitest'
import {
  AnnouncementTone,
  COIN_ANNOUNCEMENT_BUTTON_TEXT,
  COIN_ANNOUNCEMENT_LINK,
  DEFAULT_ANNOUNCEMENT_BUTTON_TEXT,
  DEFAULT_SITE_SETTINGS,
  omitPokeSettings,
  getActiveAnnouncementItems,
  getAnnouncementButtonText,
  getAnnouncementItemSignature,
  getAnnouncementSignature,
  getDefaultCoinAnnouncementText,
  toCoinAnnouncementItem,
  getAnnouncementStatus,
  getReplacedSiteImageUrls,
  isAnnouncementVisible,
  isSafeAnnouncementLink,
  isSiteImageUrl,
  parseSiteSettingsInput,
  readSettingPercent,
  toSiteSettings,
  type SiteSettings,
} from '~/utils/siteSetting'

const R2 = 'https://r2.example.com/images'
const LOGO = `${R2}/site_logo_1700000000000_abcd1234.webp`
const FAVICON = `${R2}/site_favicon_1700000000000_abcd1234.png`
const OG = `${R2}/site_og_1700000000000_abcd1234.jpg`
const COIN = `${R2}/site_coin_1700000000000_abcd1234.png`

function settings(overrides: Partial<SiteSettings> = {}): SiteSettings {
  return { ...DEFAULT_SITE_SETTINGS, ...overrides }
}

describe('parseSiteSettingsInput', () => {
  it('預設值本身可以通過檢查，洞洞樂的設定欄位不在表單範圍內', () => {
    const input = omitPokeSettings(DEFAULT_SITE_SETTINGS)
    expect(input).not.toHaveProperty('pokeGameEnabled')
    expect(input).toHaveProperty('coinRewardPercent', 1)
    expect(parseSiteSettingsInput({ ...DEFAULT_SITE_SETTINGS, pokeGameEnabled: true, pokeSpendPerChance: 500 })).toEqual({ data: input })
  })
  it('單行文字去掉換行與頭尾空白', () => {
    const result = parseSiteSettingsInput(settings({ siteName: '  我的\n網站  ' }))
    expect(result.data?.siteName).toBe('我的 網站')
  })
  it('網站名稱、描述必填，頁首主標與重點文字至少一個', () => {
    expect(parseSiteSettingsInput(settings({ siteName: ' ' })).error).toBe('請填寫網站名稱')
    expect(parseSiteSettingsInput(settings({ description: '' })).error).toBe('請填寫網站描述')
    expect(parseSiteSettingsInput(settings({ headerTitle: '', headerTitleAccent: '' })).error).toBe('頁首主標與重點文字至少填一個')
    expect(parseSiteSettingsInput(settings({ headerTitle: '', headerTitleAccent: '模時間', headerSubtitle: '' })).error).toBeUndefined()
  })
  it('文字超過長度上限', () => {
    expect(parseSiteSettingsInput(settings({ headerTitle: 'x'.repeat(13) })).error).toBe('頁首主標最多 12 個字')
  })
  it('圖片只接受網站設定自己上傳的 https 網址', () => {
    expect(parseSiteSettingsInput(settings({ logoUrl: LOGO, faviconUrl: FAVICON, ogImageUrl: OG })).error).toBeUndefined()
    expect(parseSiteSettingsInput(settings({ logoUrl: OG })).error).toBe('網站 Logo網址不正確')
    expect(parseSiteSettingsInput(settings({ logoUrl: `${R2}/model_main_img_1.webp` })).error).toBe('網站 Logo網址不正確')
    expect(parseSiteSettingsInput(settings({ ogImageUrl: OG.replace('https', 'http') })).error).toBe('分享預覽圖網址不正確')
  })
  it('公告開啟時要有文字，連結只接受站內路徑或 https', () => {
    expect(parseSiteSettingsInput(settings({ announcementEnabled: true })).error).toBe('請填寫公告文字')
    expect(parseSiteSettingsInput(settings({ announcementText: '暫停出貨', announcementLink: 'javascript:alert(1)' })).error).toContain('公告連結')
    expect(parseSiteSettingsInput(settings({ announcementText: '暫停出貨', announcementLink: '/shop' })).error).toBeUndefined()
  })
  it('公告按鈕文字：選填、限長度，沒填顯示預設', () => {
    expect(parseSiteSettingsInput(settings({ announcementText: '領新年禮物', announcementLink: '/gift/new-year', announcementButtonText: ' 立即領取 ' })).data?.announcementButtonText).toBe('立即領取')
    expect(parseSiteSettingsInput(settings({ announcementButtonText: '123456789' })).error).toBe('公告按鈕文字最多 8 個字')
    expect(getAnnouncementButtonText({ announcementButtonText: '' })).toBe(DEFAULT_ANNOUNCEMENT_BUTTON_TEXT)
    expect(getAnnouncementButtonText({ announcementButtonText: '立即領取' })).toBe('立即領取')
  })
  it('公告樣式與期間', () => {
    expect(parseSiteSettingsInput({ ...settings(), announcementTone: 'red' }).error).toBe('公告樣式不正確')
    expect(parseSiteSettingsInput(settings({ announcementStartsAt: '2026-02-02T00:00:00.000Z', announcementEndsAt: '2026-02-01T00:00:00.000Z' })).error).toBe('公告結束日不能早於開始日')
    expect(parseSiteSettingsInput(settings({ announcementStartsAt: 'abc' })).error).toBe('公告開始日格式不正確')
  })
  it('模幣回饋比例最多小數 2 位、折抵比例整數，都有上限，留空用預設', () => {
    expect(parseSiteSettingsInput(settings({ coinRewardPercent: 5, coinMaxUsePercent: 100 })).data).toMatchObject({ coinRewardPercent: 5, coinMaxUsePercent: 100 })
    expect(parseSiteSettingsInput(settings({ coinRewardPercent: 0, coinMaxUsePercent: 0 })).data).toMatchObject({ coinRewardPercent: 0, coinMaxUsePercent: 0 })
    expect(parseSiteSettingsInput({ ...settings(), coinRewardPercent: '', coinMaxUsePercent: null }).data).toMatchObject({ coinRewardPercent: 1, coinMaxUsePercent: 30 })
    expect(parseSiteSettingsInput(settings({ coinRewardPercent: 51 })).error).toContain('全站回饋比例')
    expect(parseSiteSettingsInput(settings({ coinRewardPercent: 0.1 })).data).toMatchObject({ coinRewardPercent: 0.1 })
    expect(parseSiteSettingsInput({ ...settings(), coinRewardPercent: '0.25' }).data).toMatchObject({ coinRewardPercent: 0.25 })
    expect(parseSiteSettingsInput(settings({ coinRewardPercent: 0.125 })).error).toContain('最多小數 2 位')
    expect(parseSiteSettingsInput(settings({ coinMaxUsePercent: 1.5 })).error).toContain('模幣折抵上限')
    expect(parseSiteSettingsInput(settings({ coinMaxUsePercent: 101 })).error).toContain('模幣折抵上限')
    expect(parseSiteSettingsInput(settings({ coinMaxUsePercent: -1 })).error).toContain('模幣折抵上限')
  })
  it('全站回饋開關與回饋公告文字', () => {
    expect(parseSiteSettingsInput(settings({ coinRewardEnabled: false })).data).toMatchObject({ coinRewardEnabled: false })
    expect(parseSiteSettingsInput({ ...settings(), coinRewardEnabled: undefined }).data).toMatchObject({ coinRewardEnabled: true })
    expect(parseSiteSettingsInput({ ...settings(), coinRewardEnabled: 'no' }).error).toBe('全站回饋開關格式不正確')
    expect(parseSiteSettingsInput(settings({ coinAnnouncementText: ' 消費送模幣\n ' })).data).toMatchObject({ coinAnnouncementText: '消費送模幣' })
    expect(parseSiteSettingsInput(settings({ coinAnnouncementText: '字'.repeat(101) })).error).toContain('回饋公告文字')
  })
  it('模幣圖示只接受網站設定自己上傳的網址', () => {
    expect(parseSiteSettingsInput(settings({ coinImageUrl: COIN })).data?.coinImageUrl).toBe(COIN)
    expect(parseSiteSettingsInput(settings({ coinImageUrl: LOGO })).error).toContain('模幣圖示')
  })
  it('簡稱必填', () => {
    expect(parseSiteSettingsInput(settings({ shortName: '' })).error).toBe('請填寫簡稱')
  })
  it('開關不是布林值時拒絕', () => {
    expect(parseSiteSettingsInput({ ...settings(), announcementEnabled: 'true' }).error).toBe('公告開關格式不正確')
  })
})

describe('isSafeAnnouncementLink', () => {
  it('站內路徑與 https 網址', () => {
    expect(isSafeAnnouncementLink('/shop?tab=1')).toBe(true)
    expect(isSafeAnnouncementLink('https://line.me/ti/p/abc')).toBe(true)
  })
  it('拒絕其他網站的簡寫、其他協定與含空白的路徑', () => {
    expect(isSafeAnnouncementLink('//evil.com')).toBe(false)
    expect(isSafeAnnouncementLink('/\\evil.com')).toBe(false)
    expect(isSafeAnnouncementLink('http://example.com')).toBe(false)
    expect(isSafeAnnouncementLink('javascript:alert(1)')).toBe(false)
    expect(isSafeAnnouncementLink('/shop page')).toBe(false)
  })
})

describe('isSiteImageUrl', () => {
  it('依用途比對檔名前綴', () => {
    expect(isSiteImageUrl('logo', LOGO)).toBe(true)
    expect(isSiteImageUrl('favicon', LOGO)).toBe(false)
  })
})

describe('公告顯示', () => {
  const now = new Date('2026-01-10T12:00:00.000Z')
  const base = settings({ announcementEnabled: true, announcementText: '年假暫停出貨' })
  it('開啟且有文字、在期間內才顯示（結束時間不含）', () => {
    expect(isAnnouncementVisible(base, now)).toBe(true)
    expect(isAnnouncementVisible({ ...base, announcementEnabled: false }, now)).toBe(false)
    expect(isAnnouncementVisible({ ...base, announcementText: '' }, now)).toBe(false)
    expect(isAnnouncementVisible({ ...base, announcementStartsAt: '2026-01-11T00:00:00.000Z' }, now)).toBe(false)
    expect(isAnnouncementVisible({ ...base, announcementEndsAt: now.toISOString() }, now)).toBe(false)
  })
  it('後台狀態文字', () => {
    expect(getAnnouncementStatus({ ...base, announcementEnabled: false }, now).label).toBe('未開啟')
    expect(getAnnouncementStatus({ ...base, announcementText: '' }, now).label).toBe('沒有內容')
    expect(getAnnouncementStatus({ ...base, announcementEndsAt: '2026-01-01T00:00:00.000Z' }, now).label).toBe('已結束')
    expect(getAnnouncementStatus({ ...base, announcementStartsAt: '2026-02-01T00:00:00.000Z' }, now).label).toBe('尚未開始')
    expect(getAnnouncementStatus(base, now)).toEqual({ label: '顯示中', active: true })
  })
  it('輪播清單：站長公告在前，全站回饋開啟且比例大於 0 才加回饋公告', () => {
    const coinOn = { ...base, coinRewardEnabled: true, coinRewardPercent: 0.5, coinAnnouncementText: '' }
    expect(getActiveAnnouncementItems(coinOn, now).map(item => item.key)).toEqual(['site', 'coin'])
    expect(getActiveAnnouncementItems({ ...coinOn, announcementEnabled: false }, now).map(item => item.key)).toEqual(['coin'])
    expect(getActiveAnnouncementItems({ ...coinOn, coinRewardEnabled: false }, now).map(item => item.key)).toEqual(['site'])
    expect(getActiveAnnouncementItems({ ...coinOn, coinRewardPercent: 0 }, now).map(item => item.key)).toEqual(['site'])
  })
  it('回饋公告：預設文字跟著比例，站長填了就用站長的，連到商店', () => {
    const item = toCoinAnnouncementItem({ coinRewardEnabled: true, coinRewardPercent: 0.1, coinAnnouncementText: '' })
    expect(item.text).toBe(getDefaultCoinAnnouncementText(0.1))
    expect(item.text).toContain('0.1%')
    expect(item).toMatchObject({ key: 'coin', link: COIN_ANNOUNCEMENT_LINK, buttonText: COIN_ANNOUNCEMENT_BUTTON_TEXT, coinIcon: true })
    expect(toCoinAnnouncementItem({ coinRewardEnabled: true, coinRewardPercent: 1, coinAnnouncementText: '雙倍回饋中' }).text).toBe('雙倍回饋中')
    //比例改了預設文字就不同，訪客關過也會重新顯示
    expect(getAnnouncementItemSignature(toCoinAnnouncementItem({ coinRewardEnabled: true, coinRewardPercent: 2, coinAnnouncementText: '' }))).not.toBe(getAnnouncementItemSignature(item))
  })
  it('文字或連結改了識別碼就不同', () => {
    const signature = getAnnouncementSignature(base)
    expect(getAnnouncementSignature({ ...base })).toBe(signature)
    expect(getAnnouncementSignature({ ...base, announcementText: '年假暫停出貨！' })).not.toBe(signature)
    expect(getAnnouncementSignature({ ...base, announcementLink: '/shop' })).not.toBe(signature)
  })
})

describe('toSiteSettings', () => {
  it('沒有資料用預設值', () => {
    expect(toSiteSettings(null)).toEqual(DEFAULT_SITE_SETTINGS)
  })
  it('明確挑欄位、日期轉成字串、不合法的樣式退回一般', () => {
    const result = toSiteSettings({ id: 1, updatedAt: new Date(), siteName: '站', announcementTone: 'x', announcementStartsAt: new Date('2026-01-01T00:00:00.000Z') })
    expect(result).not.toHaveProperty('id')
    expect(result).not.toHaveProperty('updatedAt')
    expect(result.siteName).toBe('站')
    expect(result.announcementTone).toBe(AnnouncementTone.Info)
    expect(result.announcementStartsAt).toBe('2026-01-01T00:00:00.000Z')
  })
})

describe('getReplacedSiteImageUrls', () => {
  it('只回傳換掉或移除的網站設定圖片', () => {
    const before = settings({ logoUrl: LOGO, faviconUrl: FAVICON, ogImageUrl: OG })
    const after = settings({ logoUrl: LOGO.replace('abcd1234', 'ffff0000'), faviconUrl: FAVICON, ogImageUrl: '' })
    expect(getReplacedSiteImageUrls(before, after)).toEqual([LOGO, OG])
  })
  it('換掉或移除模幣圖示時刪舊圖', () => {
    expect(getReplacedSiteImageUrls(settings({ coinImageUrl: COIN }), settings())).toEqual([COIN])
    expect(getReplacedSiteImageUrls(settings({ coinImageUrl: COIN }), settings({ coinImageUrl: COIN }))).toEqual([])
  })
  it('不是網站設定上傳的網址不刪', () => {
    expect(getReplacedSiteImageUrls(settings({ logoUrl: `${R2}/model_main_img_1.webp` }), settings())).toEqual([])
  })
})

describe('readSettingPercent', () => {
  it('留空用預設值，超出上限或小數太多回錯誤', () => {
    expect(readSettingPercent('', '全站回饋比例', 50, 1, 2)).toEqual({ data: 1 })
    expect(readSettingPercent('0.15', '全站回饋比例', 50, 1, 2)).toEqual({ data: 0.15 })
    expect(readSettingPercent(80, '全站回饋比例', 50, 1, 2).error).toBe('全站回饋比例必須是 0～50 的數字，最多小數 2 位')
    expect(readSettingPercent('0.125', '全站回饋比例', 50, 1, 2).error).toBeDefined()
    expect(readSettingPercent(1.5, '模幣折抵上限', 100, 30).error).toBe('模幣折抵上限必須是 0～100 的整數')
  })
})
