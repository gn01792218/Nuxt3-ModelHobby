import { isRestrictedPath } from './restrictedRoutes'
import { parsePositiveInt } from './parsePositiveInt'
import { getModelAdminPath } from './modelRoute'
import { ListingStatus } from '../types/shop'

// 瀏覽統計（自建計次）的純函式：哪些頁面要計次、頁面對應的商品/作品、輸入檢查、每日數列補零；規則見 docs/analytics.md

export type ViewItemKind = 'listing' | 'model'
export const VIEW_ITEM_KINDS: readonly ViewItemKind[] = ['listing', 'model']

export interface ViewItem {
  kind: ViewItemKind
  id: number
}

export interface DailyViewStat {
  day: string // YYYY-MM-DD（台灣時間）
  views: number
  visitors: number
}

// 後台趨勢圖可選的天數、排行可選的期間（0 代表全部）
export const TREND_DAY_OPTIONS = [7, 30, 90] as const
export const RANK_RANGE_OPTIONS = [7, 30, 0] as const
// 熱門排行每類列幾名
export const TOP_ITEM_LIMIT = 10

// 每日一律以台灣時間（UTC+8、沒有日光節約）切日
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export function getTaipeiDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + TAIPEI_OFFSET_MS).toISOString().slice(0, 10)
}

// 日期字串加減天數（YYYY-MM-DD → YYYY-MM-DD）
export function shiftDateKey(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

// 不計次的頁面：會員與站長限定頁面、購物車、登入註冊相關頁面；只統計前台公開頁面
const UNTRACKED_PATHS = new Set(['/shop/cart', '/login', '/signup', '/forgotpassword', '/resetpassword'])
export function isTrackablePath(path: string): boolean {
  const lower = path.toLowerCase().replace(/\/+$/, '') || '/'
  return !UNTRACKED_PATHS.has(lower) && !isRestrictedPath(lower)
}

// 頁面對應的單項計次：商品頁 /shop/[id]、作品展示頁 /Gallery/[id]，其餘頁面回傳 null
const ITEM_PATH_PATTERNS: { kind: ViewItemKind, pattern: RegExp }[] = [
  { kind: 'listing', pattern: /^\/shop\/(\d+)\/?$/i },
  { kind: 'model', pattern: /^\/gallery\/(\d+)\/?$/i },
]
export function getViewItemFromPath(path: string): ViewItem | null {
  for (const { kind, pattern } of ITEM_PATH_PATTERNS) {
    const id = parsePositiveInt(pattern.exec(path)?.[1])
    if (id) return { kind, id }
  }
  return null
}

// 瀏覽器端產生的匿名訪客代碼：只接受英數字與 -，長度 16~64
const VISITOR_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/
export function isValidVisitorId(value: unknown): value is string {
  return typeof value === 'string' && VISITOR_ID_PATTERN.test(value)
}

// 已知的搜尋引擎、社群預覽與程式化請求的 User-Agent，不計次
const BOT_USER_AGENT_PATTERN = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|python|curl|wget|axios|node-fetch|go-http|java\/|okhttp|scrapy|phantom|selenium|puppeteer|playwright/i
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  return !userAgent || BOT_USER_AGENT_PATTERN.test(userAgent)
}

// 計次 API 的請求內容：只收訪客代碼與頁面路徑，對應的商品/作品與頁面類型由 server 從路徑判斷；訪客代碼不對回傳 null
// 路徑格式不對時只計全站與「其他頁面」，不計單項；帶了來源（source）時另計一次到訪
export function parseViewBody(body: unknown): { visitorId: string, item: ViewItem | null, page: ReturnType<typeof classifyPagePath>, source: string | null } | null {
  if (!body || typeof body !== 'object') return null
  const { visitorId, path, source } = body as Record<string, unknown>
  if (!isValidVisitorId(visitorId)) return null
  //只有從外部進來的第一頁才帶 source（到訪），站內換頁不帶
  const sourceInput = readSourceInput(source)
  const visitSource = sourceInput ? classifySource(sourceInput) : null
  const validPath = readViewPath(path)
  if (!validPath) return { visitorId, item: null, page: { type: 'other' }, source: visitSource }
  return { visitorId, item: getViewItemFromPath(validPath), page: classifyPagePath(validPath), source: visitSource }
}

// 把有資料的日子補成連續 days 天（結束於 endDay，含當天），沒有資料的日子補 0，由舊到新
export function fillDailySeries(rows: DailyViewStat[], endDay: string, days: number): DailyViewStat[] {
  const byDay = new Map(rows.map(row => [row.day, row]))
  return Array.from({ length: days }, (_, index) => {
    const day = shiftDateKey(endDay, index - days + 1)
    const row = byDay.get(day)
    return { day, views: row?.views ?? 0, visitors: row?.visitors ?? 0 }
  })
}

// 趨勢圖縱軸的上限：取 1、2、2.5、5 × 10 的次方中不小於最大值者，讓刻度是整齊的數字；全部為 0 時用 5
export function getNiceAxisMax(max: number): number {
  if (max <= 0) return 5
  const magnitude = 10 ** Math.floor(Math.log10(max))
  const step = [1, 2, 2.5, 5, 10].find(multiple => multiple * magnitude >= max) ?? 10
  return Math.max(step * magnitude, 5)
}

// 只接受清單內的數字（query 的天數、期間），其餘回傳預設值
export function parseNumberOption<T extends number>(raw: unknown, options: readonly T[], fallback: T): T {
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw
  return options.find(option => option === value) ?? fallback
}

// ---- 頁面類型（每頁瀏覽排行） ----
// 依頁面類型統計瀏覽次數；創作者頻道依頻道分開（server 依代稱換成頻道 id 存成 creator:<id>，查不到的算其他）
export type PageType = 'home' | 'shop' | 'listing' | 'gallery' | 'creators' | 'creator' | 'other'
export const PAGE_TYPE_LABELS: Record<PageType, string> = {
  home: '首頁',
  shop: '商店',
  listing: '商品頁（合計）',
  gallery: '作品展示頁（合計）',
  creators: '創作者列表',
  creator: '創作者頻道',
  other: '其他頁面',
}
const CREATOR_PATH_PATTERN = /^\/creator\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/i
export function classifyPagePath(path: string): { type: PageType, creatorSlug?: string } {
  const lower = path.toLowerCase().replace(/\/+$/, '') || '/'
  if (lower === '/') return { type: 'home' }
  if (lower === '/shop') return { type: 'shop' }
  if (lower === '/creator') return { type: 'creators' }
  const item = getViewItemFromPath(lower)
  if (item) return { type: item.kind === 'listing' ? 'listing' : 'gallery' }
  const creatorSlug = CREATOR_PATH_PATTERN.exec(lower)?.[1]
  if (creatorSlug && creatorSlug.length <= 40) return { type: 'creator', creatorSlug }
  return { type: 'other' }
}

// 資料庫存的頁面代碼（PageViewDaily.page）→ 類型與頻道 id；格式不對的回傳 null
export function parsePageKey(page: string): { type: PageType, creatorId?: number } | null {
  const creator = /^creator:(\d+)$/.exec(page)
  if (creator) {
    const creatorId = parsePositiveInt(creator[1])
    return creatorId ? { type: 'creator', creatorId } : null
  }
  return Object.hasOwn(PAGE_TYPE_LABELS, page) && page !== 'creator' ? { type: page as PageType } : null
}

// 計次請求帶的頁面路徑：站內路徑、限長度；沒帶或格式不對時算「其他頁面」
const VIEW_PATH_MAX_LENGTH = 300
export function readViewPath(value: unknown): string | null {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && value.length <= VIEW_PATH_MAX_LENGTH ? value : null
}

// ---- 加入購物車計次（商品轉換） ----
// 存在 ItemViewDaily，kind 用這個值區分，itemId 為商品 id；同一訪客每天每件只算一次
export const CART_ADD_KIND = 'listing-cart'
export type ItemStatKind = ViewItemKind | typeof CART_ADD_KIND

export function parseCartAddBody(body: unknown): { visitorId: string, listingId: number } | null {
  if (!body || typeof body !== 'object') return null
  const { visitorId, listingId } = body as Record<string, unknown>
  const parsedId = parsePositiveInt(listingId)
  if (!isValidVisitorId(visitorId) || !parsedId) return null
  return { visitorId, listingId: parsedId }
}

// ---- 與前期比較、轉換率 ----
// 增減百分比（四捨五入到整數）；前期為 0 時無法計算回傳 null（畫面顯示「新」或不顯示）
export function getChangePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round((current - previous) / previous * 100)
}

// 轉換率百分比（小數一位）；分母為 0 時回傳 null
export function getRatePercent(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null
  return Math.round(numerator / denominator * 1000) / 10
}

// 比較的前一段期間：同長度、緊接在目前期間之前（日期字串，含頭尾）
export function getPreviousRange(endDay: string, days: number): { start: string, end: string } {
  return { start: shiftDateKey(endDay, 1 - days * 2), end: shiftDateKey(endDay, -days) }
}

// ---- 訪客來源 ----
// 每次從外部進到網站的第一頁算一次到訪：瀏覽器只送來源網站的網域（不送完整網址）或連結上的 utm_source 標記，由 server 歸類
// 存在 SourceVisitDaily.source：固定分類代碼、其他網站為 site:<網域>、不在清單的標記為 utm:<標記>
export const SOURCE_LABELS: Record<string, string> = {
  direct: '直接進入（書籤、輸入網址或 App 未帶來源）',
  google: 'Google 搜尋',
  search: '其他搜尋引擎',
  shopee: '蝦皮',
  facebook: 'Facebook',
  instagram: 'Instagram',
  threads: 'Threads',
  line: 'LINE',
  youtube: 'YouTube',
  share: '分享按鈕（系統分享或複製連結，平台不明）',
  other: '其他（當天新來源過多，未分開記錄）',
}
// 清單外的網站與標記（site:、utm:）每天最多分開記幾種，超過的併入 other，避免被灌入大量垃圾網域
export const MAX_DAILY_CUSTOM_SOURCES = 30
export function isCustomSource(source: string): boolean {
  return source.startsWith('site:') || source.startsWith('utm:')
}
// 分享連結時可用的標記（utm_source 的值），後台複製連結用；別名一起列在這裡
const UTM_SOURCE_ALIASES: Record<string, string> = {
  google: 'google', facebook: 'facebook', fb: 'facebook', instagram: 'instagram', ig: 'instagram',
  threads: 'threads', line: 'line', youtube: 'youtube', yt: 'youtube', shopee: 'shopee', share: 'share',
}
export const SHARE_SOURCE_TAGS = ['line', 'facebook', 'instagram', 'threads', 'youtube', 'shopee'] as const

const SOURCE_HOST_RULES: { source: string, pattern: RegExp }[] = [
  { source: 'google', pattern: /(^|\.)google\.[a-z.]+$/ },
  { source: 'search', pattern: /(^|\.)(bing\.com|yahoo\.com|yahoo\.co\.jp|duckduckgo\.com|baidu\.com|naver\.com|ecosia\.org)$/ },
  { source: 'shopee', pattern: /(^|\.)shopee\.[a-z.]+$/ },
  { source: 'facebook', pattern: /(^|\.)(facebook\.com|fb\.com|fb\.me)$/ },
  { source: 'instagram', pattern: /(^|\.)instagram\.com$/ },
  { source: 'threads', pattern: /(^|\.)threads\.(net|com)$/ },
  { source: 'line', pattern: /(^|\.)(line\.me|line-apps\.com|naver\.jp)$/ },
  { source: 'youtube', pattern: /(^|\.)(youtube\.com|youtu\.be)$/ },
]
const UTM_PATTERN = /^[a-z0-9_-]{1,30}$/
const HOST_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
const HOST_MAX_LENGTH = 100

export interface SourceInput {
  utm?: string
  referrerHost?: string
}

// 計次請求帶的來源：utm 標記只收英數字、_、-（30 字內），網域只收網域格式（100 字內）；都不合法時回傳 null（不計到訪）
export function readSourceInput(value: unknown): SourceInput | null {
  if (!value || typeof value !== 'object') return null
  const { utm, referrerHost } = value as Record<string, unknown>
  const result: SourceInput = {}
  if (typeof utm === 'string' && UTM_PATTERN.test(utm.toLowerCase())) result.utm = utm.toLowerCase()
  if (typeof referrerHost === 'string' && referrerHost.length <= HOST_MAX_LENGTH && HOST_PATTERN.test(referrerHost.toLowerCase())) {
    result.referrerHost = referrerHost.toLowerCase()
  }
  return result
}

// 歸類來源：連結標記優先，其次依來源網域，都沒有就是直接進入
export function classifySource(input: SourceInput): string {
  if (input.utm) return UTM_SOURCE_ALIASES[input.utm] ?? `utm:${input.utm}`
  const host = input.referrerHost?.replace(/^www\./, '')
  if (!host) return 'direct'
  return SOURCE_HOST_RULES.find(rule => rule.pattern.test(host))?.source ?? `site:${host}`
}

// 來源代碼 → 顯示名稱
export function getSourceLabel(source: string): string {
  if (source.startsWith('site:')) return `其他網站：${source.slice(5)}`
  if (source.startsWith('utm:')) return `連結標記：${source.slice(4)}`
  return SOURCE_LABELS[source] ?? source
}

// 分享連結加上來源標記（utm_source），網址不是 http(s) 時回傳 null；已有的標記會被換掉，其他參數保留
export function buildTaggedShareUrl(url: string, tag: string): string | null {
  try {
    const parsed = new URL(url.trim())
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    parsed.searchParams.set('utm_source', tag)
    return parsed.toString()
  } catch {
    return null
  }
}

// ---- 後台顯示共用 ----
// 有人加入購物車、卻沒有任何訂單（統計頁的商品轉換與賣場管理商品卡片共用）
export function hasCartWithoutOrder(stat: { carts?: number, orders?: number }): boolean {
  return (stat.carts ?? 0) > 0 && !stat.orders
}

// 統計頁上商品的連結：上架中連到前台商品頁，已下架或售完（前台可能看不到）改連到後台模型頁
export function getListingStatsLink(listing: { id: number, status: number, modelId: number }): string {
  return listing.status === ListingStatus.上架中 ? `/shop/${listing.id}` : getModelAdminPath(listing.modelId)
}
