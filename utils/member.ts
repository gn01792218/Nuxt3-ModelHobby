import type { AdminMember, MemberProfileInput } from '~/types/member'
import type { InputResult } from './modelInput'

// 會員資料與會員管理共用邏輯（前端與 server 共用）；規則見 docs/members.md

export const MEMBER_NICKNAME_MAX_LENGTH = 20
export const MEMBER_BIO_MAX_LENGTH = 200
// 「近期新加入」的天數（會員管理摘要）
export const MEMBER_RECENT_DAYS = 30

// 會員自己的暱稱與簡介的回應（GET /api/me/profile 與會員摘要共用）：沒建立過資料時一律回空字串
export function toMyProfile(row: Pick<MemberProfileInput, 'name' | 'bio'> | null): MemberProfileInput {
    return { name: row?.name ?? '', bio: row?.bio ?? '' }
}

// 頭像選單的會員摘要換頁時多久重讀一次：讓別的分頁或裝置領完節慶禮、收到禮物、活動結束後提示跟著更新，又不會每次換頁都打 API
export const MEMBER_SUMMARY_REFRESH_MS = 60 * 1000
// 換頁時要不要重讀：登入者就是上次讀的帳號、而且距離上次讀取已超過 MEMBER_SUMMARY_REFRESH_MS 才重讀（還沒讀過或換了帳號由開頁的讀取處理）
export function shouldRefreshMemberSummary(loaded: { userId: string, at: number } | null, userId: string | null | undefined, now: number): boolean {
    return !!userId && loaded?.userId === userId && now - loaded.at >= MEMBER_SUMMARY_REFRESH_MS
}

// 看不見的格式字元（Unicode Cf），可用來做出外觀相同的假名稱或反轉文字冒充他人；
// U+200D（ZWJ）只在組合 emoji（例如 👨‍👩‍👧、🏳️‍🌈）中間放行，夾在一般文字之間（例如「站‍長」）一樣拒絕
const INVISIBLE_FORMAT_CHAR = /(?!\u200D)\p{Cf}/u
const STRAY_ZWJ = /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D|\u200D(?!\p{Extended_Pictographic})/u

function readProfileText(value: unknown, label: string, maxLength: number, multiline: boolean): InputResult<string> {
    if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
    let text = (value ?? '').replace(/\r\n?/g, '\n')
    // 簡介裡的 Tab（常見於貼上的文字）轉成空白，不當成錯誤
    if (multiline) text = text.replace(/\t/g, ' ').replace(/\n{3,}/g, '\n\n')
    text = text.trim()
    // 暱稱不允許換行；簡介只允許換行，其餘控制字元一律拒絕
    // eslint-disable-next-line no-control-regex
    const control = multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/ : /[\u0000-\u001F\u007F]/
    if (control.test(text)) return { error: multiline ? `${label}含有不允許的控制字元` : `${label}不能換行或含有控制字元` }
    if (INVISIBLE_FORMAT_CHAR.test(text) || STRAY_ZWJ.test(text)) return { error: `${label}含有看不見的特殊字元（例如零寬空白），請刪除後重新輸入` }
    if (Array.from(text).length > maxLength) return { error: `${label}最多 ${maxLength} 字` }
    return { data: text }
}

// 暱稱不能含有的字詞：容易被誤認為本站人員，可拿來冒充或詐騙；簡體寫法也要列（正規化不會轉換繁簡）
export const MEMBER_RESERVED_NICKNAME_WORDS = [
    '站長', '站长', '站主', '官方', '管理員', '管理员', '管理者', '客服', '賣家', '卖家',
    'admin', 'administrator', 'official', 'moderator', 'staff',
]
// 網站名稱或簡稱正規化後至少幾個字才比對，太短的名稱（例如「模型」）會誤擋一般暱稱
const SITE_NAME_MIN_MATCH_LENGTH = 3

// 外觀跟英文字母一樣的西里爾、希臘字母，比對前換成英文（「аdmin」的 а 是西里爾字母）
const LATIN_LOOKALIKES: Record<string, string> = {
    'а': 'a', 'в': 'b', 'е': 'e', 'ѕ': 's', 'і': 'i', 'ј': 'j', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ԁ': 'd', 'ӏ': 'l',
    'α': 'a', 'β': 'b', 'ε': 'e', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x',
}

// 比對用的正規化：全形轉半形、不分大小寫、相似字母換成英文、拿掉空白與標點符號（「站 長」「Ad-min」「аdmin」也算）
function normalizeNickname(text: string): string {
    return Array.from(text.normalize('NFKC').toLowerCase())
        .map(char => LATIN_LOOKALIKES[char] ?? char)
        .join('')
        .replace(/[\s\p{P}\p{S}\u200D\uFE0F]/gu, '')
}

// 暱稱是否冒用保留字或網站名稱（siteNames：網站名稱與簡稱）；沒問題回傳 null
export function getReservedNicknameError(name: string, siteNames: string[] = []): string | null {
    const normalized = normalizeNickname(name)
    if (!normalized) return null
    const word = MEMBER_RESERVED_NICKNAME_WORDS.find(item => normalized.includes(normalizeNickname(item)))
    if (word) return `暱稱不能包含「${word}」等容易被誤認為本站人員的字詞`
    const usesSiteName = siteNames.map(normalizeNickname).some(site => Array.from(site).length >= SITE_NAME_MIN_MATCH_LENGTH && normalized.includes(site))
    return usesSiteName ? '暱稱不能包含網站名稱' : null
}

// 會員資料頁送出的暱稱與簡介：去頭尾空白、限制長度與字元、擋保留字；都可以留白
// siteNames：網站名稱與簡稱（server 讀網站設定、前端讀 useSiteSettings），暱稱不能冒用
// currentName：目前已存的暱稱，沒改暱稱時不重新檢查保留字（站長改了網站名稱後，會員仍能只改簡介）
export function parseMemberProfileInput(body: unknown, siteNames: string[] = [], currentName = ''): InputResult<MemberProfileInput> {
    if (!body || typeof body !== 'object') return { error: '資料格式不正確' }
    const source = body as Record<string, unknown>
    const name = readProfileText(source.name, '暱稱', MEMBER_NICKNAME_MAX_LENGTH, false)
    if (name.error !== undefined) return name
    const reserved = name.data === currentName ? null : getReservedNicknameError(name.data, siteNames)
    if (reserved) return { error: reserved }
    const bio = readProfileText(source.bio, '簡介', MEMBER_BIO_MAX_LENGTH, true)
    if (bio.error !== undefined) return bio
    return { data: { name: name.data, bio: bio.data } }
}

// 登入帳號帶的名稱（Google 等第三方登入的 user_metadata）
export function getAccountName(metadata: Record<string, unknown> | null | undefined): string {
    for (const key of ['full_name', 'name', 'display_name']) {
        const value = metadata?.[key]
        if (typeof value === 'string' && value.trim()) return value.trim()
    }
    return ''
}

// 會員顯示名稱：自己設定的暱稱 → 登入帳號的名稱 → fallback
export function getMemberDisplayName(nickname: string | null | undefined, accountName: string, fallback = '會員'): string {
    return nickname?.trim() || accountName.trim() || fallback
}

// 一次對多位會員操作時（發券、送套件、發洞洞樂次數）彈窗副標：「第一位的名稱 等 N 位會員」
export function describeMemberTargets(members: { nickname: string | null | undefined, accountName: string, email: string }[]): string {
    const [first] = members
    if (!first) return ''
    const name = getMemberDisplayName(first.nickname, first.accountName, first.email)
    return members.length > 1 ? `${name} 等 ${members.length} 位會員` : name
}

// 會員管理顯示的日期（台灣時間，例如 2026/12/30）；沒有值回傳 fallback
export function formatMemberDate(value: string | null | undefined, fallback = '–'): string {
    if (!value) return fallback
    return new Date(value)
        .toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' })
        .replace(/\s/g, ' ')
}

// 會員管理的排序：網址代碼 → 說明文字
export const MEMBER_SORTS = {
    newest: '最新加入',
    'last-sign-in': '最近登入',
    'paid-total': '消費金額最高',
    'paid-orders': '成交訂單最多',
    'last-order': '最近下單',
    favorites: '收藏最多',
} as const
export type MemberSort = keyof typeof MEMBER_SORTS
export const MEMBER_SORT_CODES = Object.keys(MEMBER_SORTS) as MemberSort[]

const time = (value: string | null) => (value ? new Date(value).getTime() : 0)
const SORT_KEYS: Record<MemberSort, (member: AdminMember) => number> = {
    newest: member => time(member.createdAt),
    'last-sign-in': member => time(member.lastSignInAt),
    'paid-total': member => member.paidTotal,
    'paid-orders': member => member.paidOrderCount,
    'last-order': member => time(member.lastOrderAt),
    favorites: member => member.favoriteCount,
}

// 依排序由大到小排列，相同時新加入的在前；不改動原陣列
export function sortMembers(members: AdminMember[], sort: MemberSort): AdminMember[] {
    const key = SORT_KEYS[sort]
    return [...members].sort((a, b) => key(b) - key(a) || time(b.createdAt) - time(a.createdAt))
}

// 會員管理的分頁標籤（網址存名稱）
// 近 MEMBER_RECENT_DAYS 天內加入（摘要卡片與分頁標籤共用同一個口徑）
export function isRecentMember(member: Pick<AdminMember, 'createdAt'>, now = new Date()): boolean {
    return time(member.createdAt) >= now.getTime() - MEMBER_RECENT_DAYS * 24 * 60 * 60 * 1000
}

export const MEMBER_TAB_RECENT = `近 ${MEMBER_RECENT_DAYS} 天新加入`
export const MEMBER_TABS: { label: string, match: (member: AdminMember) => boolean }[] = [
    { label: '全部', match: () => true },
    { label: MEMBER_TAB_RECENT, match: member => isRecentMember(member) },
    { label: '有成交', match: member => member.paidOrderCount > 0 },
    { label: '沒成交', match: member => member.paidOrderCount === 0 },
    { label: 'Email 未驗證', match: member => !member.emailVerified },
]

// 關鍵字比對 Email、暱稱、登入帳號名稱（不分大小寫）
export function filterMembers(members: AdminMember[], keyword: string): AdminMember[] {
    const text = keyword.trim().toLowerCase()
    if (!text) return members
    return members.filter(member => [member.email, member.nickname, member.accountName].some(value => value.toLowerCase().includes(text)))
}

// 會員管理摘要：總人數、近 MEMBER_RECENT_DAYS 天新加入、有成交的人數與成交總額
export function summarizeMembers(members: AdminMember[], now = new Date()) {
    const buyers = members.filter(member => member.paidOrderCount > 0)
    return {
        total: members.length,
        recent: members.filter(member => isRecentMember(member, now)).length,
        buyers: buyers.length,
        paidTotal: buyers.reduce((sum, member) => sum + member.paidTotal, 0),
    }
}

export interface MemberAuthRow {
    id: string
    email: string | null
    email_confirmed_at: Date | null
    created_at: Date
    last_sign_in_at: Date | null
    raw_user_meta_data: Record<string, unknown> | null
}
export interface MemberStatRows {
    profiles: { userId: string, name: string }[]
    paidOrders: { userId: string, count: number, total: number }[]
    lastOrders: { userId: string, createdAt: Date | null }[]
    grants: { userId: string, count: number }[]
    redemptions: { userId: string, count: number }[]
    favorites: { userId: string, count: number }[]
}

// 把 auth.users 與各資料表的統計合併成會員清單；統計裡沒有對應帳號的（例如已刪除的帳號）不列出
export function mergeMemberStats(users: MemberAuthRow[], stats: MemberStatRows): AdminMember[] {
    const byUser = <T extends { userId: string }>(rows: T[]) => new Map(rows.map(row => [row.userId, row]))
    const profiles = byUser(stats.profiles)
    const paidOrders = byUser(stats.paidOrders)
    const lastOrders = byUser(stats.lastOrders)
    const grants = byUser(stats.grants)
    const redemptions = byUser(stats.redemptions)
    const favorites = byUser(stats.favorites)
    return users.map(user => ({
        userId: user.id,
        email: user.email ?? '',
        emailVerified: !!user.email && !!user.email_confirmed_at,
        nickname: profiles.get(user.id)?.name ?? '',
        accountName: getAccountName(user.raw_user_meta_data),
        createdAt: new Date(user.created_at).toISOString(),
        lastSignInAt: user.last_sign_in_at ? new Date(user.last_sign_in_at).toISOString() : null,
        paidOrderCount: paidOrders.get(user.id)?.count ?? 0,
        paidTotal: paidOrders.get(user.id)?.total ?? 0,
        lastOrderAt: lastOrders.get(user.id)?.createdAt?.toISOString() ?? null,
        couponHeld: grants.get(user.id)?.count ?? 0,
        couponUsed: redemptions.get(user.id)?.count ?? 0,
        favoriteCount: favorites.get(user.id)?.count ?? 0,
    }))
}
