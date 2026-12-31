import { describe, expect, it } from 'vitest'
import {
  formatAuthorNames,
  getCreatorBioExcerpt,
  getCreatorLinkItems,
  getCreatorWorks,
  getCreatorSeoDescription,
  getDefaultCreator,
  getModelAuthors,
  getModelCoverAuthor,
  getReplacedCreatorImageUrls,
  isCreatorModel,
  isValidCreatorLink,
  isValidCreatorSlug,
  parseCreatorInput,
  parseFinishInfoAuthor,
  resolveFinishInfoAuthor,
  toCreator,
  withAuthorNames,
  type CreatorSummary,
} from '~/utils/creator'

const R2 = 'https://r2.example.com/images'
const AVATAR = `${R2}/creator_avatar_1700000000000_abcd1234.webp`
const BANNER = `${R2}/creator_banner_1700000000000_abcd1234.webp`

const MAIN: CreatorSummary = { id: 1, slug: 'mengze', name: '洪夢澤', avatarUrl: '', bannerUrl: '' }
const GUEST: CreatorSummary = { id: 2, slug: 'guest', name: '客座作者', avatarUrl: '', bannerUrl: '' }
const CREATORS = [MAIN, GUEST]

describe('resolveFinishInfoAuthor', () => {
  it('有選頻道用頻道', () => {
    expect(resolveFinishInfoAuthor({ creatorId: 2, authorName: null }, CREATORS)).toEqual({ name: '客座作者', creator: GUEST })
  })
  it('沒選頻道但有填名稱，只顯示名稱', () => {
    expect(resolveFinishInfoAuthor({ creatorId: null, authorName: ' 委託上色 ' }, CREATORS)).toEqual({ name: '委託上色', creator: null })
  })
  it('都沒有用預設頻道（排序最前面的）', () => {
    expect(resolveFinishInfoAuthor({}, CREATORS)).toEqual({ name: '洪夢澤', creator: MAIN })
    expect(resolveFinishInfoAuthor(undefined, CREATORS)).toEqual({ name: '洪夢澤', creator: MAIN })
    expect(getDefaultCreator(CREATORS)).toBe(MAIN)
  })
  it('選的頻道不存在時改看名稱，再退回預設頻道', () => {
    expect(resolveFinishInfoAuthor({ creatorId: 99, authorName: '某人' }, CREATORS)).toEqual({ name: '某人', creator: null })
    expect(resolveFinishInfoAuthor({ creatorId: 99 }, CREATORS)).toEqual({ name: '洪夢澤', creator: MAIN })
  })
  it('沒有任何頻道又沒填名稱時不顯示作者', () => {
    expect(resolveFinishInfoAuthor({}, [])).toBeNull()
  })
})

describe('模型的作者', () => {
  const model = {
    finish_infos: [
      { creatorId: null, authorName: '委託上色', gallery: ['a.jpg'] },
      { creatorId: 1, authorName: null, gallery: ['b.jpg'] },
      { creatorId: null, authorName: null, gallery: [] },
    ],
  }
  it('卡片的作者跟封面照一樣取第一筆完成作品', () => {
    expect(getModelCoverAuthor(model, CREATORS)).toEqual({ name: '委託上色', creator: null })
  })
  it('所有作者去掉重複（預設頻道與指定同一個頻道算同一位）', () => {
    const authors = getModelAuthors(model, CREATORS)
    expect(authors.map(author => author.name)).toEqual(['委託上色', '洪夢澤'])
    expect(formatAuthorNames(authors)).toBe('委託上色、洪夢澤')
  })
  it('名稱接上創作者；沒有作者時只回名稱', () => {
    expect(withAuthorNames('鋼彈', getModelAuthors(model, CREATORS))).toBe('鋼彈 by 委託上色、洪夢澤')
    expect(withAuthorNames('鋼彈', [])).toBe('鋼彈')
  })
  it('超過兩位創作者時寫「A 等 N 位」', () => {
    const authors = [{ name: 'A', creator: null }, { name: 'B', creator: null }, { name: 'C', creator: null }]
    expect(withAuthorNames('鋼彈', authors)).toBe('鋼彈 by A 等 3 位')
  })
  it('沒有完成作品時是預設頻道', () => {
    expect(getModelAuthors({ finish_infos: [] }, CREATORS)).toEqual([{ name: '洪夢澤', creator: MAIN }])
  })
  it('頻道的作品：有完成照且作者是該頻道的完成作品至少一筆', () => {
    expect(isCreatorModel(model, 1, CREATORS)).toBe(true)
    expect(isCreatorModel(model, 2, CREATORS)).toBe(false)
    // 沒有完成照的完成作品不算
    expect(isCreatorModel({ finish_infos: [{ creatorId: 2, gallery: [] }] }, 2, CREATORS)).toBe(false)
  })
})

describe('parseFinishInfoAuthor', () => {
  it('選了頻道就不存名稱', () => {
    expect(parseFinishInfoAuthor({ creatorId: 2, authorName: '某人' })).toEqual({ data: { creatorId: 2, authorName: null } })
  })
  it('名稱去掉控制字元與空白，空白存 null', () => {
    expect(parseFinishInfoAuthor({ authorName: ' 某\n人 ' })).toEqual({ data: { creatorId: null, authorName: '某 人' } })
    expect(parseFinishInfoAuthor({ authorName: '   ' })).toEqual({ data: { creatorId: null, authorName: null } })
    expect(parseFinishInfoAuthor({})).toEqual({ data: { creatorId: null, authorName: null } })
  })
  it('格式不正確或太長回錯誤', () => {
    expect(parseFinishInfoAuthor({ creatorId: 'abc' }).error).toBeDefined()
    expect(parseFinishInfoAuthor({ creatorId: -1 }).error).toBeDefined()
    expect(parseFinishInfoAuthor({ authorName: 123 }).error).toBeDefined()
    expect(parseFinishInfoAuthor({ authorName: 'a'.repeat(31) }).error).toBeDefined()
  })
})

describe('代稱與社群連結', () => {
  it('代稱只接受小寫英數字與 -', () => {
    expect(isValidCreatorSlug('mengze')).toBe(true)
    expect(isValidCreatorSlug('team-01')).toBe(true)
    expect(isValidCreatorSlug('a')).toBe(false)
    expect(isValidCreatorSlug('MengZe')).toBe(false)
    expect(isValidCreatorSlug('-abc')).toBe(false)
    expect(isValidCreatorSlug('a--b')).toBe(false)
    expect(isValidCreatorSlug('中文')).toBe(false)
    expect(isValidCreatorSlug('../admin')).toBe(false)
  })
  it('平台連結要 https 且是該平台網域（含子網域）', () => {
    expect(isValidCreatorLink('instagram', 'https://www.instagram.com/abc')).toBe(true)
    expect(isValidCreatorLink('instagram', 'http://instagram.com/abc')).toBe(false)
    expect(isValidCreatorLink('instagram', 'https://evil-instagram.com/abc')).toBe(false)
    expect(isValidCreatorLink('instagram', 'https://instagram.com.evil.com/abc')).toBe(false)
    expect(isValidCreatorLink('youtube', 'https://youtu.be/xyz')).toBe(true)
    expect(isValidCreatorLink('website', 'https://example.com')).toBe(true)
    expect(isValidCreatorLink('website', 'javascript:alert(1)')).toBe(false)
    expect(isValidCreatorLink('website', 'https://user:pass@example.com')).toBe(false)
  })
  it('顯示用連結依平台固定順序，只列有填的', () => {
    expect(getCreatorLinkItems({ website: 'https://example.com', instagram: 'https://instagram.com/a' }).map(item => item.key)).toEqual(['instagram', 'website'])
  })
})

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

describe('轉換與舊圖', () => {
  it('資料庫的一筆只挑公開欄位，連結不合法的略過', () => {
    expect(toCreator({ id: 1, slug: 'mengze', name: '洪夢澤', avatarUrl: '', bannerUrl: '', bio: '<p>hi</p>', links: { instagram: 'javascript:alert(1)', website: 'https://example.com' }, sortOrder: 0 }))
      .toEqual({ id: 1, slug: 'mengze', name: '洪夢澤', avatarUrl: '', bannerUrl: '', bio: '<p>hi</p>', links: { website: 'https://example.com' } })
  })
  it('換掉或移除的舊圖才刪，且只刪頻道自己上傳的圖', () => {
    expect(getReplacedCreatorImageUrls({ avatarUrl: AVATAR, bannerUrl: BANNER }, { avatarUrl: '', bannerUrl: BANNER })).toEqual([AVATAR])
    expect(getReplacedCreatorImageUrls({ avatarUrl: `${R2}/model_1.jpg`, bannerUrl: '' }, { avatarUrl: '', bannerUrl: '' })).toEqual([])
  })
  it('搜尋描述：簡介去掉 HTML，沒有簡介用預設句子', () => {
    expect(getCreatorSeoDescription({ name: '洪夢澤', bio: '<p>喜歡&nbsp;戰車</p><p>也做飛機</p>' })).toBe('喜歡 戰車 也做飛機')
    expect(getCreatorSeoDescription({ name: '洪夢澤', bio: '' })).toBe('洪夢澤的模型完成作品與介紹。')
    expect(getCreatorSeoDescription({ name: 'x', bio: `<p>${'字'.repeat(200)}</p>` })).toHaveLength(120)
  })
})

describe('getCreatorBioExcerpt', () => {
  it('去掉 HTML 取前幾個字，超過補「…」', () => {
    expect(getCreatorBioExcerpt('<p>喜歡戰車</p><p>也做飛機</p>', 20)).toBe('喜歡戰車 也做飛機')
    expect(getCreatorBioExcerpt('<p>一二三四五六</p>', 4)).toBe('一二三…')
    expect(getCreatorBioExcerpt('', 10)).toBe('')
  })
})

describe('getCreatorWorks', () => {
  const models = [
    { id: 1, finish_infos: [{ creatorId: 1, gallery: ['a.jpg'], finished_date: '2024-01-01' }] },
    { id: 2, finish_infos: [{ creatorId: null, gallery: ['b.jpg'], finished_date: '2025-06-01' }] },
    { id: 3, finish_infos: [{ creatorId: 2, gallery: ['c.jpg'], finished_date: '2025-01-01' }] },
    { id: 4, finish_infos: [{ creatorId: 1, gallery: [], finished_date: '2026-01-01' }] },
  ]
  it('只列該頻道有完成照的作品，最新完成在前', () => {
    expect(getCreatorWorks(models, 1, CREATORS).map(model => model.id)).toEqual([2, 1])
    expect(getCreatorWorks(models, 2, CREATORS).map(model => model.id)).toEqual([3])
  })
  it('可以排除正在看的作品', () => {
    expect(getCreatorWorks(models, 1, CREATORS, 2).map(model => model.id)).toEqual([1])
  })
})
