import { describe, expect, it } from 'vitest'
import { buildPlatformShareUrl, buildShareMessage, buildShareUrl } from '~/utils/share'

const url = 'https://example.com/shop/12?utm_source=line'
const text = '鋼彈模型 | 模型站'

describe('buildShareUrl', () => {
  it('加上來源標記', () => {
    expect(buildShareUrl('https://example.com/shop/12', 'share')).toBe('https://example.com/shop/12?utm_source=share')
  })
  it('網址不合法時退回原網址', () => {
    expect(buildShareUrl('not a url', 'share')).toBe('not a url')
  })
})

describe('buildShareMessage', () => {
  it('名稱換行接網址', () => {
    expect(buildShareMessage(text, url)).toBe(`${text}\n${url}`)
  })
})

describe('buildPlatformShareUrl', () => {
  it('LINE 分開帶名稱與網址', () => {
    const shareUrl = new URL(buildPlatformShareUrl('line', url, text))
    expect(shareUrl.searchParams.get('url')).toBe(url)
    expect(shareUrl.searchParams.get('text')).toBe(text)
  })
  it('Threads 帶名稱與網址', () => {
    const shareUrl = new URL(buildPlatformShareUrl('threads', url, text))
    expect(shareUrl.searchParams.get('text')).toBe(buildShareMessage(text, url))
  })
  it('Facebook 只帶網址', () => {
    const shareUrl = new URL(buildPlatformShareUrl('facebook', url, text))
    expect(shareUrl.searchParams.get('u')).toBe(url)
  })
})

describe('分享按鈕的通用標記', () => {
  it('歸類成固定來源，不佔自訂標記名額', async () => {
    const { classifySource, getSourceLabel } = await import('~/utils/pageView')
    const { GENERIC_SHARE_TAG } = await import('~/utils/share')
    expect(classifySource({ utm: GENERIC_SHARE_TAG })).toBe('share')
    expect(getSourceLabel('share')).not.toBe('share')
  })
})
