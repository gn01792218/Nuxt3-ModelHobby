import { describe, expect, it } from 'vitest'
import { SITE_ALTERNATE_NAMES, SITE_NAME, buildRobotsTxt, buildSitemapXml, buildWebSiteJsonLd, toAbsoluteUrl, toPageTitle } from '~/utils/seo'

const SITE = 'https://example.com'

describe('toPageTitle', () => {
  it('頁面名稱接上網站名稱', () => {
    expect(toPageTitle('模型出清')).toBe(`模型出清 | ${SITE_NAME}`)
  })
  it('可指定網站名稱（後台網站設定）', () => {
    expect(toPageTitle('商店', '我的模型站')).toBe('商店 | 我的模型站')
    expect(toPageTitle(undefined, '我的模型站')).toBe('我的模型站')
  })
  it('沒有或空白的頁面名稱只用網站名稱', () => {
    expect(toPageTitle()).toBe(SITE_NAME)
    expect(toPageTitle('  ')).toBe(SITE_NAME)
  })
})

describe('toAbsoluteUrl', () => {
  it('去掉查詢字串與錨點', () => {
    expect(toAbsoluteUrl(SITE, '/?brand=田宮#explore')).toBe('https://example.com/')
    expect(toAbsoluteUrl(SITE, '/Gallery/3#finish-1')).toBe('https://example.com/Gallery/3')
  })
  it('網站網址結尾的斜線與缺少開頭斜線的路徑都能正確組合', () => {
    expect(toAbsoluteUrl('https://example.com/', 'shop')).toBe('https://example.com/shop')
  })
})

describe('buildSitemapXml', () => {
  it('列出不重複的絕對網址', () => {
    const xml = buildSitemapXml(SITE, ['/', '/shop', '/shop'])
    expect(xml.match(/<loc>/g)).toHaveLength(2)
    expect(xml).toContain('<loc>https://example.com/shop</loc>')
  })
  it('跳脫 XML 特殊字元', () => {
    expect(buildSitemapXml('https://example.com/a&b', ['/'])).toContain('https://example.com/a&amp;b/')
  })
})

describe('buildRobotsTxt', () => {
  it('禁止收錄會員頁面並指向 sitemap', () => {
    const robots = buildRobotsTxt(SITE)
    expect(robots).toContain('Disallow: /User/')
    expect(robots).toContain('Sitemap: https://example.com/sitemap.xml')
  })
})

describe('buildWebSiteJsonLd', () => {
  it('產生 WebSite 結構化資料，網址為首頁，預設用預設站名', () => {
    const data = JSON.parse(buildWebSiteJsonLd(`${SITE}/`))
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      alternateName: [...new Set(['模時間', ...SITE_ALTERNATE_NAMES])].filter(name => name !== SITE_NAME),
      url: 'https://example.com/',
    })
  })
  it('名稱用網站設定的站名，簡稱加進別名，舊品牌別名保留且不重複', () => {
    const data = JSON.parse(buildWebSiteJsonLd(SITE, { siteName: '新站名', shortName: '新簡稱' }))
    expect(data.name).toBe('新站名')
    expect(data.alternateName).toEqual(['新簡稱', ...SITE_ALTERNATE_NAMES])
    const same = JSON.parse(buildWebSiteJsonLd(SITE, { siteName: '新站名', shortName: '模時間' }))
    expect(same.alternateName.filter((name: string) => name === '模時間')).toHaveLength(1)
  })
  it('字串裡不出現 <，不會跳出 script 標籤', () => {
    expect(buildWebSiteJsonLd(SITE)).not.toContain('<')
  })
})
