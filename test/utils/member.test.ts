import { describe, it, expect } from 'vitest'
import type { AdminMember } from '@/types/member'
import {
  MEMBER_BIO_MAX_LENGTH,
  MEMBER_NICKNAME_MAX_LENGTH,
  MEMBER_TABS,
  MEMBER_TAB_RECENT,
  isRecentMember,
  filterMembers,
  formatMemberDate,
  getAccountName,
  getMemberDisplayName,
  mergeMemberStats,
  parseMemberProfileInput,
  sortMembers,
  summarizeMembers,
  toMyProfile,
  shouldRefreshMemberSummary,
  MEMBER_SUMMARY_REFRESH_MS,
} from '@/utils/member'

function member(overrides: Partial<AdminMember>): AdminMember {
  return {
    userId: 'u1',
    email: 'a@example.com',
    emailVerified: true,
    nickname: '',
    accountName: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastSignInAt: null,
    paidOrderCount: 0,
    paidTotal: 0,
    lastOrderAt: null,
    couponHeld: 0,
    couponUsed: 0,
    favoriteCount: 0,
    ...overrides,
  }
}

describe('parseMemberProfileInput', () => {
  it('should trim text and allow blank values', () => {
    expect(parseMemberProfileInput({ name: '  小明 ', bio: '' })).toEqual({ data: { name: '小明', bio: '' } })
    expect(parseMemberProfileInput({})).toEqual({ data: { name: '', bio: '' } })
  })

  it('should keep newlines in bio but collapse long blank runs', () => {
    expect(parseMemberProfileInput({ name: 'a', bio: '第一行\r\n\n\n\n第二行' })).toEqual({ data: { name: 'a', bio: '第一行\n\n第二行' } })
  })

  it('should reject newlines or control characters in nickname', () => {
    expect(parseMemberProfileInput({ name: '小\n明' }).error).toBe('暱稱不能換行或含有控制字元')
    expect(parseMemberProfileInput({ name: 'a\u0007' }).error).toBe('暱稱不能換行或含有控制字元')
    expect(parseMemberProfileInput({ name: 'a', bio: 'x\u0007y' }).error).toBe('簡介含有不允許的控制字元')
    expect(parseMemberProfileInput({ name: 'a', bio: 'x\ty' }).data?.bio).toBe('x y')
  })

  it('should limit length by characters', () => {
    expect(parseMemberProfileInput({ name: '字'.repeat(MEMBER_NICKNAME_MAX_LENGTH) }).error).toBeUndefined()
    expect(parseMemberProfileInput({ name: '字'.repeat(MEMBER_NICKNAME_MAX_LENGTH + 1) }).error).toBe(`暱稱最多 ${MEMBER_NICKNAME_MAX_LENGTH} 字`)
    expect(parseMemberProfileInput({ bio: '字'.repeat(MEMBER_BIO_MAX_LENGTH + 1) }).error).toBe(`簡介最多 ${MEMBER_BIO_MAX_LENGTH} 字`)
  })

  it('should reject invisible format characters', () => {
    expect(parseMemberProfileInput({ name: '\u202E長站' }).error).toBe('暱稱含有看不見的特殊字元（例如零寬空白），請刪除後重新輸入')
    expect(parseMemberProfileInput({ name: '站長\u200B' }).error).toBe('暱稱含有看不見的特殊字元（例如零寬空白），請刪除後重新輸入')
    expect(parseMemberProfileInput({ name: '站\u200D長' }).error).toBe('暱稱含有看不見的特殊字元（例如零寬空白），請刪除後重新輸入')
    expect(parseMemberProfileInput({ name: '塗裝人🏳️\u200D🌈' }).data?.name).toBe('塗裝人🏳️\u200D🌈')
    expect(parseMemberProfileInput({ name: '👨\u200D👩\u200D👧' }).error).toBeUndefined()
    expect(parseMemberProfileInput({ bio: 'a\uFEFFb' }).error).toBe('簡介含有看不見的特殊字元（例如零寬空白），請刪除後重新輸入')
  })

  it('should reject reserved words and site names in nickname', () => {
    expect(parseMemberProfileInput({ name: '站 長小明' }).error).toBe('暱稱不能包含「站長」等容易被誤認為本站人員的字詞')
    expect(parseMemberProfileInput({ name: 'ＡＤ-Min' }).error).toBe('暱稱不能包含「admin」等容易被誤認為本站人員的字詞')
    expect(parseMemberProfileInput({ name: '模時間 小幫手' }, ['Hobby 模時間 Time', '模時間']).error).toBe('暱稱不能包含網站名稱')
    expect(parseMemberProfileInput({ name: '模型阿宅' }, ['Hobby 模時間 Time', '模']).data?.name).toBe('模型阿宅')
    expect(parseMemberProfileInput({ name: '模型新手' }, ['模型']).data?.name).toBe('模型新手')
    expect(parseMemberProfileInput({ name: '站长小明' }).error).toBe('暱稱不能包含「站长」等容易被誤認為本站人員的字詞')
    expect(parseMemberProfileInput({ name: '官方卖家' }).error).toBe('暱稱不能包含「官方」等容易被誤認為本站人員的字詞')
    expect(parseMemberProfileInput({ name: '\u0430dmin' }).error).toBe('暱稱不能包含「admin」等容易被誤認為本站人員的字詞')
  })

  it('should not recheck an unchanged nickname', () => {
    expect(parseMemberProfileInput({ name: '模時間迷', bio: '新簡介' }, ['模時間'], '模時間迷').data).toEqual({ name: '模時間迷', bio: '新簡介' })
    expect(parseMemberProfileInput({ name: '模時間粉' }, ['模時間'], '模時間迷').error).toBe('暱稱不能包含網站名稱')
    expect(parseMemberProfileInput({ name: '', bio: '我是站長的朋友' }).error).toBeUndefined()
  })

  it('should reject non-string values', () => {
    expect(parseMemberProfileInput(null).error).toBe('資料格式不正確')
    expect(parseMemberProfileInput({ name: 123 }).error).toBe('暱稱格式不正確')
  })
})

describe('display names', () => {
  it('should read the account name from metadata', () => {
    expect(getAccountName({ full_name: ' 王小明 ' })).toBe('王小明')
    expect(getAccountName({ name: 'Ming' })).toBe('Ming')
    expect(getAccountName({ avatar_url: 'x' })).toBe('')
    expect(getAccountName(null)).toBe('')
  })

  it('should prefer nickname, then account name, then fallback', () => {
    expect(getMemberDisplayName('暱稱', '王小明')).toBe('暱稱')
    expect(getMemberDisplayName('  ', '王小明')).toBe('王小明')
    expect(getMemberDisplayName(null, '')).toBe('會員')
    expect(getMemberDisplayName('', '', 'a@example.com')).toBe('a@example.com')
  })
})

describe('formatMemberDate', () => {
  it('should format in Taiwan time and use fallback for empty values', () => {
    const expected = new Date('2026-12-30T17:00:00.000Z')
      .toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' })
      .replace(/\s/g, ' ')
    expect(formatMemberDate('2026-12-30T17:00:00.000Z')).toBe(expected)
    expect(expected).toContain('31')
    expect(formatMemberDate(null)).toBe('–')
  })
})

describe('filterMembers and sortMembers', () => {
  const list = [
    member({ userId: 'a', email: 'amy@example.com', nickname: '阿美', createdAt: '2026-01-01T00:00:00.000Z', paidTotal: 500 }),
    member({ userId: 'b', email: 'bob@example.com', accountName: 'Bob Lin', createdAt: '2026-03-01T00:00:00.000Z', paidTotal: 2000, lastSignInAt: '2026-03-02T00:00:00.000Z' }),
    member({ userId: 'c', email: 'cat@example.com', createdAt: '2026-02-01T00:00:00.000Z', paidTotal: 500 }),
  ]

  it('should match email, nickname and account name case-insensitively', () => {
    expect(filterMembers(list, 'AMY').map(m => m.userId)).toEqual(['a'])
    expect(filterMembers(list, '阿美').map(m => m.userId)).toEqual(['a'])
    expect(filterMembers(list, 'lin').map(m => m.userId)).toEqual(['b'])
    expect(filterMembers(list, '  ')).toBe(list)
  })

  it('should sort descending and break ties by newest member', () => {
    expect(sortMembers(list, 'newest').map(m => m.userId)).toEqual(['b', 'c', 'a'])
    expect(sortMembers(list, 'paid-total').map(m => m.userId)).toEqual(['b', 'c', 'a'])
    expect(sortMembers(list, 'last-sign-in').map(m => m.userId)).toEqual(['b', 'c', 'a'])
    expect(list.map(m => m.userId)).toEqual(['a', 'b', 'c'])
  })
})

describe('MEMBER_TABS', () => {
  it('should split members by paid orders and email verification', () => {
    const list = [
      member({ userId: 'a', paidOrderCount: 1 }),
      member({ userId: 'b' }),
      member({ userId: 'c', emailVerified: false }),
    ]
    const ids = (label: string) => list.filter(MEMBER_TABS.find(tab => tab.label === label)!.match).map(m => m.userId)
    expect(ids('全部')).toEqual(['a', 'b', 'c'])
    expect(ids('有成交')).toEqual(['a'])
    expect(ids('沒成交')).toEqual(['b', 'c'])
    expect(ids('Email 未驗證')).toEqual(['c'])
  })

  it('should treat members who joined within the recent days as new', () => {
    const now = new Date('2026-12-30T00:00:00.000Z')
    expect(isRecentMember({ createdAt: '2026-12-01T00:00:00.000Z' }, now)).toBe(true)
    expect(isRecentMember({ createdAt: '2026-11-29T23:59:59.000Z' }, now)).toBe(false)
    expect(MEMBER_TABS.some(tab => tab.label === MEMBER_TAB_RECENT)).toBe(true)
  })
})

describe('summarizeMembers', () => {
  it('should count total, recent and paying members', () => {
    const now = new Date('2026-12-30T00:00:00.000Z')
    const summary = summarizeMembers([
      member({ createdAt: '2026-12-20T00:00:00.000Z', paidOrderCount: 2, paidTotal: 1200 }),
      member({ createdAt: '2026-10-01T00:00:00.000Z', paidOrderCount: 1, paidTotal: 300 }),
      member({ createdAt: '2026-12-29T00:00:00.000Z' }),
    ], now)
    expect(summary).toEqual({ total: 3, recent: 2, buyers: 2, paidTotal: 1500 })
  })
})

describe('mergeMemberStats', () => {
  it('should combine auth users with stats and default missing ones to zero', () => {
    const merged = mergeMemberStats([
      { id: 'u1', email: 'a@example.com', email_confirmed_at: new Date('2026-01-01T00:00:00.000Z'), created_at: new Date('2026-01-01T00:00:00.000Z'), last_sign_in_at: null, raw_user_meta_data: { full_name: '王小明', avatar_url: 'https://x' } },
      { id: 'u2', email: null, email_confirmed_at: null, created_at: new Date('2026-02-01T00:00:00.000Z'), last_sign_in_at: new Date('2026-02-02T00:00:00.000Z'), raw_user_meta_data: null },
    ], {
      profiles: [{ userId: 'u1', name: '小明' }],
      paidOrders: [{ userId: 'u1', count: 2, total: 1500 }, { userId: 'gone', count: 1, total: 100 }],
      lastOrders: [{ userId: 'u1', createdAt: new Date('2026-03-01T00:00:00.000Z') }],
      grants: [{ userId: 'u1', count: 1 }],
      redemptions: [{ userId: 'u1', count: 1 }],
      favorites: [{ userId: 'u2', count: 4 }],
    })
    expect(merged).toEqual([
      {
        userId: 'u1', email: 'a@example.com', emailVerified: true, nickname: '小明', accountName: '王小明',
        createdAt: '2026-01-01T00:00:00.000Z', lastSignInAt: null,
        paidOrderCount: 2, paidTotal: 1500, lastOrderAt: '2026-03-01T00:00:00.000Z',
        couponHeld: 1, couponUsed: 1, favoriteCount: 0,
      },
      {
        userId: 'u2', email: '', emailVerified: false, nickname: '', accountName: '',
        createdAt: '2026-02-01T00:00:00.000Z', lastSignInAt: '2026-02-02T00:00:00.000Z',
        paidOrderCount: 0, paidTotal: 0, lastOrderAt: null,
        couponHeld: 0, couponUsed: 0, favoriteCount: 4,
      },
    ])
  })
})

describe('toMyProfile', () => {
  it('沒建立過資料時回空字串，有資料照原樣回', () => {
    expect(toMyProfile(null)).toEqual({ name: '', bio: '' })
    expect(toMyProfile({ name: '小明', bio: '喜歡鋼彈' })).toEqual({ name: '小明', bio: '喜歡鋼彈' })
  })
})

describe('shouldRefreshMemberSummary', () => {
  const userId = '11111111-1111-4111-8111-111111111111'
  const at = 1_000_000

  it('同一個帳號、超過間隔才重讀', () => {
    expect(shouldRefreshMemberSummary({ userId, at }, userId, at + MEMBER_SUMMARY_REFRESH_MS - 1)).toBe(false)
    expect(shouldRefreshMemberSummary({ userId, at }, userId, at + MEMBER_SUMMARY_REFRESH_MS)).toBe(true)
  })

  it('還沒讀過、換了帳號或未登入都不重讀（交給開頁的讀取）', () => {
    const later = at + MEMBER_SUMMARY_REFRESH_MS * 2
    expect(shouldRefreshMemberSummary(null, userId, later)).toBe(false)
    expect(shouldRefreshMemberSummary({ userId: 'other', at }, userId, later)).toBe(false)
    expect(shouldRefreshMemberSummary({ userId, at }, null, later)).toBe(false)
  })
})
