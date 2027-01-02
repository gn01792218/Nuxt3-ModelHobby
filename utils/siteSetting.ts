import type { InputResult } from './modelInput'
import { isManagedImageUrl, MANAGED_IMAGE_URL_MAX_LENGTH, type ManagedImageSpec } from './managedImage'
import { COIN_MAX_USE_PERCENT_DEFAULT, COIN_NAME, COIN_REWARD_PERCENT_DECIMALS, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_MAX, formatCoinRewardPercent, getEffectiveCoinRewardPercent } from './coin'

// 網站設定（後台「網站設定」）：欄位、預設值與檢查集中在這裡，前端表單與 server 共用

export enum AnnouncementTone {
  Info = 'info',
  Warning = 'warning',
}

export const SITE_IMAGE_KINDS = ['logo', 'favicon', 'og', 'coin'] as const
export type SiteImageKind = typeof SITE_IMAGE_KINDS[number]

// 全部是公開資料（前台每一頁都會用到），不要在這裡加只給站長看的欄位
export interface SiteSettings {
  siteName: string //分頁標題、搜尋結果、分享預覽的網站名稱
  shortName: string //簡稱：通知信的寄件人名稱與主旨開頭（例如【模時間】），也列入搜尋引擎的品牌別名
  headerTitle: string //頁首主標的前段
  headerTitleAccent: string //頁首主標的重點段（粉紅色），接在前段後面
  headerSubtitle: string //頁首主標下方的小字
  description: string //搜尋引擎與分享預覽的全站預設描述
  logoUrl: string //頁首圖示，空字串用預設的立方體圖示
  faviconUrl: string //瀏覽器分頁圖示，空字串用 /favicon.ico
  ogImageUrl: string //全站預設的分享預覽圖，空字串代表不提供
  announcementEnabled: boolean
  announcementText: string
  announcementLink: string //站內路徑（/ 開頭）或 https 網址，空字串代表不可點
  announcementButtonText: string //有連結時公告右側按鈕的文字，空字串用 DEFAULT_ANNOUNCEMENT_BUTTON_TEXT
  announcementTone: AnnouncementTone
  announcementStartsAt: string | null //開始日 00:00（ISO），null 代表即日起
  announcementEndsAt: string | null //結束日隔天 00:00（ISO，不含），null 代表不限
  pokeGameEnabled: boolean //洞洞樂是否開放（後台「洞洞樂」頁設定，網站設定表單不改）
  pokeSpendPerChance: number | null //訂單商品金額每滿幾元送 1 次戳洞機會，null 代表不送
  coinImageUrl: string //模幣圖示，空字串用預設的 COIN_DEFAULT_IMAGE（見 utils/coin.ts）
  coinRewardEnabled: boolean //全站回饋開關：關閉時只停依比例的回饋（商品另外設定的固定枚數照送），公告列也不輪播回饋公告
  coinRewardPercent: number //商品沒有另外設定回饋枚數時，依實付商品金額回饋的百分比（最多小數 2 位，0 代表不回饋）
  coinAnnouncementText: string //全站回饋開啟時公告列輪播的文字，空字串用 getDefaultCoinAnnouncementText
  coinMaxUsePercent: number //一筆訂單最多用模幣折抵商品金額的百分比（0 代表不能折抵）
}

// 洞洞樂的設定欄位：在「洞洞樂」頁另外改，網站設定表單不改
export const POKE_SETTING_KEYS = ['pokeGameEnabled', 'pokeSpendPerChance'] as const
export type PokeSettingKey = typeof POKE_SETTING_KEYS[number]

// 網站設定表單能改的欄位
export type SiteSettingsInput = Omit<SiteSettings, PokeSettingKey>

// 拿掉洞洞樂的設定欄位（存網站設定、建立預設那一筆時用）
export function omitPokeSettings<T extends Partial<SiteSettings>>(settings: T): Omit<T, PokeSettingKey> {
  const result = { ...settings }
  for (const key of POKE_SETTING_KEYS) delete result[key]
  return result
}

export const SITE_NAME_MAX_LENGTH = 40
export const SITE_SHORT_NAME_MAX_LENGTH = 12
export const SITE_HEADER_TEXT_MAX_LENGTH = 12 //頁首在 320px 寬的手機上還要放得下會員按鈕
export const SITE_DESCRIPTION_MAX_LENGTH = 200
export const ANNOUNCEMENT_TEXT_MAX_LENGTH = 100
export const ANNOUNCEMENT_LINK_MAX_LENGTH = 300
export const ANNOUNCEMENT_BUTTON_TEXT_MAX_LENGTH = 8 //手機上跟公告文字擠在同一行，要短
export const DEFAULT_ANNOUNCEMENT_BUTTON_TEXT = '前往'
// 各用途的圖片處理方式（server 用 sharp 重新輸出，上傳限制見 utils/managedImage.ts）與後台顯示的建議尺寸
export const SITE_IMAGE_SPECS: Record<SiteImageKind, ManagedImageSpec> = {
  logo: { label: '網站 Logo', hint: '顯示在頁首站名左邊，建議正方形、透明底，至少 256×256', width: 256, height: 256, fit: 'inside', format: 'webp' },
  favicon: { label: '分頁圖示', hint: '瀏覽器分頁與手機主畫面捷徑的小圖示，建議正方形，至少 192×192', width: 192, height: 192, fit: 'contain', format: 'png' },
  og: { label: '分享預覽圖', hint: '分享到 LINE、Facebook 時顯示，會裁成 1200×630（橫式 1.91:1）', width: 1200, height: 630, fit: 'cover', format: 'jpeg' },
  coin: { label: '模幣圖示', hint: '顯示在金額旁邊的小圖示，建議正方形、透明底，至少 128×128；縮到文字大小也要認得出來', width: 128, height: 128, fit: 'contain', format: 'png' },
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'Hobby 模時間 Time',
  shortName: '模時間',
  headerTitle: 'Hobby',
  headerTitleAccent: '模時間',
  headerSubtitle: 'TIME',
  description: '模型山積越來越多?!同樣的模型不小心買了幾百個?!作品沒有展示的空間?!喜愛動手的膠佬們有福啦!這個網站可以幫助你控管你的模型庫存、購買資訊等等!還在等什麼，快點加入或看看其他作者的作品吧!',
  logoUrl: '',
  faviconUrl: '',
  ogImageUrl: '',
  announcementEnabled: false,
  announcementText: '',
  announcementLink: '',
  announcementButtonText: '',
  announcementTone: AnnouncementTone.Info,
  announcementStartsAt: null,
  announcementEndsAt: null,
  pokeGameEnabled: false,
  pokeSpendPerChance: null,
  coinImageUrl: '',
  coinRewardEnabled: true,
  coinRewardPercent: COIN_REWARD_PERCENT_DEFAULT,
  coinAnnouncementText: '',
  coinMaxUsePercent: COIN_MAX_USE_PERCENT_DEFAULT,
}

// 公告右側按鈕的文字：沒填用預設「前往」
export function getAnnouncementButtonText(settings: Pick<SiteSettings, 'announcementButtonText'>): string {
  return settings.announcementButtonText.trim() || DEFAULT_ANNOUNCEMENT_BUTTON_TEXT
}

// 通知信用的網站簡稱：寄件人名稱與主旨開頭，去掉換行與控制字元，沒有就用預設簡稱
export function mailBrand(shortName?: string | null): string {
  return (shortName ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim() || DEFAULT_SITE_SETTINGS.shortName
}

export const SITE_IMAGE_FILE_PREFIX = 'site'

export function getSiteImageFilePrefix(kind: SiteImageKind): string {
  return `${SITE_IMAGE_FILE_PREFIX}_${kind}_`
}

// 只接受網站設定自己上傳的圖（檔名前綴）；server 另外檢查網址開頭是本站的 R2
export function isSiteImageUrl(kind: SiteImageKind, url: string): boolean {
  return isManagedImageUrl(getSiteImageFilePrefix(kind), url)
}

// 公告連結：站內路徑（/ 開頭，不能是 // 或 /\ 這種會被當成其他網站的寫法）或 https 網址
export function isSafeAnnouncementLink(link: string): boolean {
  if (link.startsWith('/')) return !/^\/[/\\]/.test(link) && !/[\s\u0000-\u001F]/.test(link)
  try {
    const url = new URL(link)
    return url.protocol === 'https:' && !!url.hostname
  } catch {
    return false
  }
}

export function isExternalLink(link: string): boolean {
  return /^https:\/\//.test(link)
}

// 公告目前是否該顯示：已啟用、有文字、在顯示期間內（結束時間不含）
export function isAnnouncementVisible(settings: Pick<SiteSettings, 'announcementEnabled' | 'announcementText' | 'announcementStartsAt' | 'announcementEndsAt'>, now = new Date()): boolean {
  return getAnnouncementStatus(settings, now).active
}

// 後台顯示的公告狀態
export function getAnnouncementStatus(settings: Pick<SiteSettings, 'announcementEnabled' | 'announcementText' | 'announcementStartsAt' | 'announcementEndsAt'>, now = new Date()): { label: string, active: boolean } {
  if (!settings.announcementEnabled) return { label: '未開啟', active: false }
  if (!settings.announcementText) return { label: '沒有內容', active: false }
  if (settings.announcementEndsAt && new Date(settings.announcementEndsAt).getTime() <= now.getTime()) return { label: '已結束', active: false }
  if (settings.announcementStartsAt && new Date(settings.announcementStartsAt).getTime() > now.getTime()) return { label: '尚未開始', active: false }
  return { label: '顯示中', active: true }
}

// 公告內容的識別碼：訪客關閉公告時記下，文字或連結改了就不同，會重新顯示
export function getAnnouncementSignature(settings: Pick<SiteSettings, 'announcementText' | 'announcementLink'>): string {
  return hashAnnouncement(settings.announcementText, settings.announcementLink)
}

// 公告列輪播的一則：站長公告（site）或全站回饋開啟時自動加上的回饋公告（coin）
export type AnnouncementKey = 'site' | 'coin'
export interface AnnouncementItem {
  key: AnnouncementKey
  text: string
  link: string
  buttonText: string
  tone: AnnouncementTone
  coinIcon: boolean //回饋公告用模幣圖示取代樣式圖示
}
export const COIN_ANNOUNCEMENT_LINK = '/shop'
export const COIN_ANNOUNCEMENT_BUTTON_TEXT = '去逛逛'
export const ANNOUNCEMENT_ROTATE_SECONDS = 6 //兩則以上時每幾秒換下一則

type CoinAnnouncementFields = Pick<SiteSettings, 'coinRewardEnabled' | 'coinRewardPercent' | 'coinAnnouncementText'>

// 回饋公告的預設文字：依目前比例產生，站長沒另外填時用
export function getDefaultCoinAnnouncementText(rewardPercent: number): string {
  return `全站消費回饋 ${formatCoinRewardPercent(rewardPercent)} ${COIN_NAME}，下次結帳可折抵現金！`
}

export function toSiteAnnouncementItem(settings: Pick<SiteSettings, 'announcementText' | 'announcementLink' | 'announcementButtonText' | 'announcementTone'>): AnnouncementItem {
  return { key: 'site', text: settings.announcementText, link: settings.announcementLink, buttonText: getAnnouncementButtonText(settings), tone: settings.announcementTone, coinIcon: false }
}

export function toCoinAnnouncementItem(settings: CoinAnnouncementFields): AnnouncementItem {
  return {
    key: 'coin',
    text: settings.coinAnnouncementText.trim() || getDefaultCoinAnnouncementText(settings.coinRewardPercent),
    link: COIN_ANNOUNCEMENT_LINK,
    buttonText: COIN_ANNOUNCEMENT_BUTTON_TEXT,
    tone: AnnouncementTone.Warning,
    coinIcon: true,
  }
}

// 全站回饋開啟而且比例大於 0 時才輪播回饋公告
export function isCoinAnnouncementActive(settings: Pick<SiteSettings, 'coinRewardEnabled' | 'coinRewardPercent'>): boolean {
  return getEffectiveCoinRewardPercent(settings) > 0
}

// 目前該顯示的公告（站長公告在前），還沒扣掉訪客關過的
export function getActiveAnnouncementItems(settings: SiteSettings, now = new Date()): AnnouncementItem[] {
  return [
    ...(isAnnouncementVisible(settings, now) ? [toSiteAnnouncementItem(settings)] : []),
    ...(isCoinAnnouncementActive(settings) ? [toCoinAnnouncementItem(settings)] : []),
  ]
}

export function getAnnouncementItemSignature(item: Pick<AnnouncementItem, 'text' | 'link'>): string {
  return hashAnnouncement(item.text, item.link)
}

function hashAnnouncement(text: string, link: string): string {
  const source = `${text}\n${link}`
  let hash = 5381
  for (let i = 0; i < source.length; i++) hash = ((hash * 33) ^ source.charCodeAt(i)) >>> 0
  return hash.toString(36)
}

// 單行文字：換行與控制字元換成空白、去掉頭尾空白
function readLine(value: unknown, label: string, maxLength: number, required: boolean): InputResult<string> {
  if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
  const text = (value ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
  if (required && !text) return { error: `請填寫${label}` }
  if (text.length > maxLength) return { error: `${label}最多 ${maxLength} 個字` }
  return { data: text }
}

function readImageUrl(value: unknown, kind: SiteImageKind): InputResult<string> {
  if (value === undefined || value === null || value === '') return { data: '' }
  if (typeof value !== 'string' || value.length > MANAGED_IMAGE_URL_MAX_LENGTH || !isSiteImageUrl(kind, value)) return { error: `${SITE_IMAGE_SPECS[kind].label}網址不正確` }
  return { data: value }
}

// 百分比欄位：0～max 的整數，沒帶用預設值
// decimals：最多幾位小數（0 代表只能填整數）
// 百分比欄位：留空用預設值；後台表單試算與 parseSiteSettingsInput 共用，錯誤訊息一致
export function readSettingPercent(value: unknown, label: string, max: number, fallback: number, decimals = 0): InputResult<number> {
  if (value === undefined || value === null || value === '') return { data: fallback }
  const number = Number(value)
  if (!isPercentValue(number, max, decimals)) return { error: decimals ? `${label}必須是 0～${max} 的數字，最多小數 ${decimals} 位` : `${label}必須是 0～${max} 的整數` }
  return { data: Number(number.toFixed(decimals)) }
}

function isPercentValue(value: unknown, max: number, decimals: number): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) return false
  const scaled = value * 10 ** decimals
  return Math.abs(scaled - Math.round(scaled)) < 1e-6
}

function readDate(value: unknown, label: string): InputResult<string | null> {
  if (value === null || value === undefined || value === '') return { data: null }
  const date = new Date(typeof value === 'string' ? value : NaN)
  if (Number.isNaN(date.getTime())) return { error: `${label}格式不正確` }
  return { data: date.toISOString() }
}

// 站長儲存網站設定的欄位白名單檢查（前端送出前與 server 共用）
export function parseSiteSettingsInput(body: unknown): InputResult<SiteSettingsInput> {
  const source = (body ?? {}) as Record<string, unknown>
  const siteName = readLine(source.siteName, '網站名稱', SITE_NAME_MAX_LENGTH, true)
  if (siteName.error !== undefined) return siteName
  const shortName = readLine(source.shortName, '簡稱', SITE_SHORT_NAME_MAX_LENGTH, true)
  if (shortName.error !== undefined) return shortName
  const headerTitle = readLine(source.headerTitle, '頁首主標', SITE_HEADER_TEXT_MAX_LENGTH, false)
  if (headerTitle.error !== undefined) return headerTitle
  const headerTitleAccent = readLine(source.headerTitleAccent, '頁首主標重點文字', SITE_HEADER_TEXT_MAX_LENGTH, false)
  if (headerTitleAccent.error !== undefined) return headerTitleAccent
  if (!headerTitle.data && !headerTitleAccent.data) return { error: '頁首主標與重點文字至少填一個' }
  const headerSubtitle = readLine(source.headerSubtitle, '頁首副標', SITE_HEADER_TEXT_MAX_LENGTH, false)
  if (headerSubtitle.error !== undefined) return headerSubtitle
  const description = readLine(source.description, '網站描述', SITE_DESCRIPTION_MAX_LENGTH, true)
  if (description.error !== undefined) return description

  const logoUrl = readImageUrl(source.logoUrl, 'logo')
  if (logoUrl.error !== undefined) return logoUrl
  const faviconUrl = readImageUrl(source.faviconUrl, 'favicon')
  if (faviconUrl.error !== undefined) return faviconUrl
  const ogImageUrl = readImageUrl(source.ogImageUrl, 'og')
  if (ogImageUrl.error !== undefined) return ogImageUrl
  const coinImageUrl = readImageUrl(source.coinImageUrl, 'coin')
  if (coinImageUrl.error !== undefined) return coinImageUrl
  if (source.coinRewardEnabled !== undefined && typeof source.coinRewardEnabled !== 'boolean') return { error: '全站回饋開關格式不正確' }
  const coinRewardEnabled = typeof source.coinRewardEnabled === 'boolean' ? source.coinRewardEnabled : DEFAULT_SITE_SETTINGS.coinRewardEnabled
  const coinRewardPercent = readSettingPercent(source.coinRewardPercent, '全站回饋比例', COIN_REWARD_PERCENT_MAX, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DECIMALS)
  if (coinRewardPercent.error !== undefined) return coinRewardPercent
  const coinAnnouncementText = readLine(source.coinAnnouncementText, '回饋公告文字', ANNOUNCEMENT_TEXT_MAX_LENGTH, false)
  if (coinAnnouncementText.error !== undefined) return coinAnnouncementText
  const coinMaxUsePercent = readSettingPercent(source.coinMaxUsePercent, '模幣折抵上限', 100, COIN_MAX_USE_PERCENT_DEFAULT)
  if (coinMaxUsePercent.error !== undefined) return coinMaxUsePercent

  if (source.announcementEnabled !== undefined && typeof source.announcementEnabled !== 'boolean') return { error: '公告開關格式不正確' }
  const announcementEnabled = source.announcementEnabled === true
  const announcementText = readLine(source.announcementText, '公告文字', ANNOUNCEMENT_TEXT_MAX_LENGTH, announcementEnabled)
  if (announcementText.error !== undefined) return announcementText
  const announcementLink = readLine(source.announcementLink, '公告連結', ANNOUNCEMENT_LINK_MAX_LENGTH, false)
  if (announcementLink.error !== undefined) return announcementLink
  if (announcementLink.data && !isSafeAnnouncementLink(announcementLink.data)) return { error: '公告連結要是站內路徑（/ 開頭）或 https:// 開頭的網址' }
  const announcementButtonText = readLine(source.announcementButtonText, '公告按鈕文字', ANNOUNCEMENT_BUTTON_TEXT_MAX_LENGTH, false)
  if (announcementButtonText.error !== undefined) return announcementButtonText
  const tone = source.announcementTone ?? AnnouncementTone.Info
  if (!Object.values(AnnouncementTone).includes(tone as AnnouncementTone)) return { error: '公告樣式不正確' }
  const startsAt = readDate(source.announcementStartsAt, '公告開始日')
  if (startsAt.error !== undefined) return startsAt
  const endsAt = readDate(source.announcementEndsAt, '公告結束日')
  if (endsAt.error !== undefined) return endsAt
  if (startsAt.data && endsAt.data && new Date(endsAt.data) <= new Date(startsAt.data)) return { error: '公告結束日不能早於開始日' }

  return {
    data: {
      siteName: siteName.data,
      shortName: shortName.data,
      headerTitle: headerTitle.data,
      headerTitleAccent: headerTitleAccent.data,
      headerSubtitle: headerSubtitle.data,
      description: description.data,
      logoUrl: logoUrl.data,
      faviconUrl: faviconUrl.data,
      ogImageUrl: ogImageUrl.data,
      announcementEnabled,
      announcementText: announcementText.data,
      announcementLink: announcementLink.data,
      announcementButtonText: announcementButtonText.data,
      announcementTone: tone as AnnouncementTone,
      announcementStartsAt: startsAt.data,
      announcementEndsAt: endsAt.data,
      coinImageUrl: coinImageUrl.data,
      coinRewardEnabled,
      coinRewardPercent: coinRewardPercent.data,
      coinAnnouncementText: coinAnnouncementText.data,
      coinMaxUsePercent: coinMaxUsePercent.data,
    },
  }
}

// 資料庫的一筆轉成公開資料：明確挑欄位，資料不合法的值退回預設
export function toSiteSettings(row: Record<string, unknown> | null): SiteSettings {
  if (!row) return DEFAULT_SITE_SETTINGS
  const text = (value: unknown, fallback: string) => typeof value === 'string' ? value : fallback
  const date = (value: unknown) => value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : null
  const percent = (value: unknown, max: number, fallback: number, decimals = 0) => isPercentValue(value, max, decimals) ? Number(value.toFixed(decimals)) : fallback
  const tone = Object.values(AnnouncementTone).includes(row.announcementTone as AnnouncementTone) ? row.announcementTone as AnnouncementTone : AnnouncementTone.Info
  return {
    siteName: text(row.siteName, '') || DEFAULT_SITE_SETTINGS.siteName,
    shortName: text(row.shortName, '') || DEFAULT_SITE_SETTINGS.shortName,
    headerTitle: text(row.headerTitle, ''),
    headerTitleAccent: text(row.headerTitleAccent, ''),
    headerSubtitle: text(row.headerSubtitle, ''),
    description: text(row.description, '') || DEFAULT_SITE_SETTINGS.description,
    logoUrl: text(row.logoUrl, ''),
    faviconUrl: text(row.faviconUrl, ''),
    ogImageUrl: text(row.ogImageUrl, ''),
    announcementEnabled: row.announcementEnabled === true,
    announcementText: text(row.announcementText, ''),
    announcementLink: text(row.announcementLink, ''),
    announcementButtonText: text(row.announcementButtonText, ''),
    announcementTone: tone,
    announcementStartsAt: date(row.announcementStartsAt),
    announcementEndsAt: date(row.announcementEndsAt),
    pokeGameEnabled: row.pokeGameEnabled === true,
    pokeSpendPerChance: typeof row.pokeSpendPerChance === 'number' && row.pokeSpendPerChance > 0 ? row.pokeSpendPerChance : null,
    coinImageUrl: text(row.coinImageUrl, ''),
    coinRewardEnabled: row.coinRewardEnabled !== false,
    coinRewardPercent: percent(row.coinRewardPercent, COIN_REWARD_PERCENT_MAX, COIN_REWARD_PERCENT_DEFAULT, COIN_REWARD_PERCENT_DECIMALS),
    coinAnnouncementText: text(row.coinAnnouncementText, ''),
    coinMaxUsePercent: percent(row.coinMaxUsePercent, 100, COIN_MAX_USE_PERCENT_DEFAULT),
  }
}

// 換掉或移除後不再使用的舊圖網址（只回傳網站設定自己上傳的圖），儲存成功後刪除
export function getReplacedSiteImageUrls(before: SiteSettings, after: SiteSettings): string[] {
  const pairs: [SiteImageKind, string, string][] = [
    ['logo', before.logoUrl, after.logoUrl],
    ['favicon', before.faviconUrl, after.faviconUrl],
    ['og', before.ogImageUrl, after.ogImageUrl],
    ['coin', before.coinImageUrl, after.coinImageUrl],
  ]
  return pairs.filter(([kind, oldUrl, newUrl]) => oldUrl && oldUrl !== newUrl && isSiteImageUrl(kind, oldUrl)).map(([, oldUrl]) => oldUrl)
}
