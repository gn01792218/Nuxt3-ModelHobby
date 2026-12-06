import { describe, expect, it } from 'vitest'
import { SITE_NAME, buildRobotsTxt, buildSitemapXml, toAbsoluteUrl, toPageTitle } from '~/utils/seo'

const SITE = 'https://example.com'

describe('toPageTitle', () => {
  it('頁面名稱接上網站名稱', () => {
    expect(toPageTitle('模型出清')).toBe(`模型出清 | ${SITE_NAME}`)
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
