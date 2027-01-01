import { describe, expect, it } from 'vitest'
import { parseCreatorInput, toCreator } from '~/utils/creatorInput'

const R2 = 'https://r2.example.com/images'
const AVATAR = `${R2}/creator_avatar_1700000000000_abcd1234.webp`
const BANNER = `${R2}/creator_banner_1700000000000_abcd1234.webp`

describe('parseCreatorInput', () => {
  const valid = {
    name: ' 洪夢澤 ',
    slug: 'mengze',
    avatarUrl: AVATAR,
    bannerUrl: BANNER,
    bio: '<p>你好<script>alert(1)</script></p>',
    links: { instagram: 'https://instagram.com/abc', facebook: '', id: 'x' },
    id: 99,
  }
  it('只留白名單欄位、清洗簡介、略過空白連結', () => {
    const result = parseCreatorInput(valid)
    expect(result.error).toBeUndefined()
    expect(result.data).toEqual({
      name: '洪夢澤',
      slug: 'mengze',
      avatarUrl: AVATAR,
      bannerUrl: BANNER,
      bio: '<p>你好</p>',
      links: { instagram: 'https://instagram.com/abc' },
    })
  })
  it('必填與格式檢查', () => {
    expect(parseCreatorInput({ ...valid, name: '' }).error).toBe('請填寫頻道名稱')
    expect(parseCreatorInput({ ...valid, slug: 'Bad Slug' }).error).toBeDefined()
    expect(parseCreatorInput({ ...valid, links: { instagram: 'https://facebook.com/abc' } }).error).toBeDefined()
    expect(parseCreatorInput({ ...valid, links: [] }).error).toBeDefined()
  })
  it('圖片網址只接受頻道自己上傳的圖', () => {
    expect(parseCreatorInput({ ...valid, avatarUrl: BANNER }).error).toBeDefined()
    expect(parseCreatorInput({ ...valid, avatarUrl: `${R2}/site_logo_1.webp` }).error).toBeDefined()
    expect(parseCreatorInput({ ...valid, avatarUrl: '' }).data?.avatarUrl).toBe('')
  })
})

describe('toCreator', () => {
  it('資料庫的一筆只挑公開欄位，連結不合法的略過', () => {
    expect(toCreator({ id: 1, slug: 'mengze', name: '洪夢澤', avatarUrl: '', bannerUrl: '', bio: '<p>hi</p>', links: { instagram: 'javascript:alert(1)', website: 'https://example.com' }, sortOrder: 0 }))
      .toEqual({ id: 1, slug: 'mengze', name: '洪夢澤', avatarUrl: '', bannerUrl: '', bio: '<p>hi</p>', links: { website: 'https://example.com' } })
  })
})
