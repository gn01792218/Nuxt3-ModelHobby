import type { InputResult } from "./modelInput"
import { fromCouponPeriod, toCouponPeriod } from "./coupon"

// 商店休假：全站（站長統一關閉）與各賣家帳號（模型建立者）各一份設定，休假中商品照常顯示、可加入購物車，但不能下單
// 設定全部是公開資料（說明文字與日期），判斷是否休假中一律用這裡的函式，前台顯示與 server 下單檢查共用

// 全站設定在資料表的 scope；賣家設定的 scope 是賣家帳號的 userId
export const SITE_VACATION_SCOPE = 'site'
export const VACATION_MESSAGE_MAX_LENGTH = 200

export enum VacationKind {
  Site = 'site',
  Seller = 'seller',
}

export interface ShopVacation {
  enabled: boolean
  message: string //前台顯示的休假說明，空字串用預設文字
  startsAt: string | null //開始日 00:00（ISO），null 代表即日起
  endsAt: string | null //結束日隔天 00:00（ISO，不含），到了自動恢復營業；null 代表直到站長關閉
  returnDate: string | null //預計恢復營業日 00:00（ISO），只顯示、不會自動恢復；有 endsAt 時不使用
}

// 後台讀到的設定：兩組休假設定與待處理的訂單筆數（unpaid 待付款＋待確認入帳、awaitingDelivery 待出貨＋待面交）
export interface AdminVacationSetting {
  site: ShopVacation
  mine: ShopVacation
  pendingOrders: { unpaid: number, awaitingDelivery: number }
}

export interface ActiveVacation {
  kind: VacationKind
  vacation: ShopVacation
}

export const EMPTY_VACATION: ShopVacation = {
  enabled: false,
  message: '',
  startsAt: null,
  endsAt: null,
  returnDate: null,
}

const DEFAULT_MESSAGES: Record<VacationKind, string> = {
  [VacationKind.Site]: '商店休假中，暫停接受新訂單',
  [VacationKind.Seller]: '賣家休假中，暫停接受新訂單',
}

// 後台顯示的狀態；active 為 true 代表現在休假中，scheduled 為 true 代表已排定、還沒開始
export function getVacationStatus(vacation: ShopVacation | null | undefined, now = new Date()): { label: string, active: boolean, scheduled: boolean } {
  if (!vacation?.enabled) return { label: '營業中', active: false, scheduled: false }
  if (vacation.endsAt && new Date(vacation.endsAt).getTime() <= now.getTime()) return { label: '休假已結束，營業中', active: false, scheduled: false }
  if (vacation.startsAt && new Date(vacation.startsAt).getTime() > now.getTime()) return { label: `已排定 ${formatTaiwanMonthDay(vacation.startsAt)} 開始休假`, active: false, scheduled: true }
  return { label: '休假中', active: true, scheduled: false }
}

export function isVacationActive(vacation: ShopVacation | null | undefined, now = new Date()): boolean {
  return getVacationStatus(vacation, now).active
}

// 商品目前適用的休假：全站優先，全站沒休假才看賣家自己的設定
export function getActiveVacation(site: ShopVacation | null | undefined, seller: ShopVacation | null | undefined, now = new Date()): ActiveVacation | null {
  if (site && isVacationActive(site, now)) return { kind: VacationKind.Site, vacation: site }
  if (seller && isVacationActive(seller, now)) return { kind: VacationKind.Seller, vacation: seller }
  return null
}

// 購物車／結帳的商品裡第一件休假中的（全站休假時就是第一件），沒有回傳 null
export function findVacationBlock<T extends { sellerVacation?: ShopVacation | null }>(site: ShopVacation | null | undefined, listings: T[], now = new Date()): { active: ActiveVacation, listing: T } | null {
  for (const listing of listings) {
    const active = getActiveVacation(site, listing.sellerVacation, now)
    if (active) return { active, listing }
  }
  return null
}

// 購物車與結帳頁的阻擋訊息：有休假中的商品時回傳原因，沒有回傳空字串；商品名稱由呼叫端傳入取名稱的函式
export function getVacationBlockMessage<T extends { sellerVacation?: ShopVacation | null }>(site: ShopVacation | null | undefined, listings: T[], getTitle: (listing: T) => string, now = new Date()): string {
  const block = findVacationBlock(site, listings, now)
  return block ? getVacationOrderError(block.active, getTitle(block.listing)) : ''
}

export function getVacationMessage(active: ActiveVacation): string {
  return active.vacation.message || DEFAULT_MESSAGES[active.kind]
}

// 台灣日期 M/D：固定用 UTC+8 計算，不依執行環境的時區（SSR 在 UTC 主機上也一致）
export function formatTaiwanMonthDay(iso: string): string {
  const date = new Date(new Date(iso).getTime() + 8 * 60 * 60 * 1000)
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`
}

// 預計恢復營業日：有結束日用結束日的隔天（自動恢復那天），否則用手填的預計恢復日；日期已過就不顯示
export function getVacationReturnText(vacation: ShopVacation, now = new Date()): string {
  const date = vacation.endsAt ?? vacation.returnDate
  if (!date || new Date(date).getTime() <= now.getTime()) return ''
  return `預計 ${formatTaiwanMonthDay(date)} 恢復營業`
}

// 商品列表（商店頁、首頁商品區）的休假橫幅：全站休假，或列表商品全都是休假中的賣家；只有部分賣家休假時回傳 null，由商品卡片各自標示
export function getListVacation<T extends { sellerVacation?: ShopVacation | null }>(site: ShopVacation | null | undefined, listings: T[], now = new Date()): ActiveVacation | null {
  const siteActive = getActiveVacation(site, null, now)
  if (siteActive) return siteActive
  if (!listings.length) return null
  const actives = listings.map(listing => getActiveVacation(null, listing.sellerVacation, now))
  if (!actives.every(Boolean)) return null
  //不同賣家的設定不一樣時不顯示任一位的說明與日期，改用預設的賣家休假文字
  const first = actives[0]!
  const same = actives.every(active => JSON.stringify(active!.vacation) === JSON.stringify(first.vacation))
  return same ? first : { kind: VacationKind.Seller, vacation: { ...EMPTY_VACATION, enabled: true } }
}

// 結束日前幾天開始在後台提醒
export const VACATION_REMIND_DAYS = 3
const DAY_MS = 24 * 60 * 60 * 1000

// 後台提醒：休假快結束（自動恢復營業前 VACATION_REMIND_DAYS 天內），或已過預計恢復營業日卻還在休假（不會自動恢復，容易忘記關）
export function getVacationReminder(vacation: ShopVacation | null | undefined, now = new Date()): string {
  if (!vacation || !isVacationActive(vacation, now)) return ''
  if (vacation.endsAt) {
    const days = Math.ceil((new Date(vacation.endsAt).getTime() - now.getTime()) / DAY_MS)
    return days <= VACATION_REMIND_DAYS ? `${formatTaiwanMonthDay(vacation.endsAt)} 自動恢復營業（剩 ${days} 天）` : ''
  }
  if (vacation.returnDate && new Date(vacation.returnDate).getTime() <= now.getTime()) {
    return `已過預計恢復營業日 ${formatTaiwanMonthDay(vacation.returnDate)}，仍在休假中，要恢復營業請關閉休假`
  }
  return ''
}

// 後台（賣場設定選單、賣場管理與訂單管理頁上方）列出休假中或已排定的商店，休假中的附上恢復日或提醒
export function getVacationAdminNotes(setting: { site: ShopVacation, mine: ShopVacation }, now = new Date()): { text: string, reminder: string }[] {
  return ([['全站商店', setting.site], ['我的商店', setting.mine]] as const)
    .map(([label, vacation]) => ({ label, vacation, status: getVacationStatus(vacation, now) }))
    .filter(({ status }) => status.active || status.scheduled)
    .map(({ label, vacation, status }) => {
      const reminder = getVacationReminder(vacation, now)
      const returnText = status.active && !reminder ? getVacationReturnText(vacation, now) : ''
      return { text: [`${label}：${status.label}`, returnText].filter(Boolean).join('，'), reminder }
    })
}

// 購物車、結帳頁與 server 下單共用的阻擋訊息
export function getVacationOrderError(active: ActiveVacation, title: string): string {
  return active.kind === VacationKind.Site
    ? '商店休假中，暫停接受新訂單，恢復營業後即可結帳'
    : `「${title}」的賣家休假中，暫停接受新訂單，請先移除後再結帳`
}

// 資料庫列轉成前後端共用的格式
export function toShopVacation(row: { enabled: boolean, message: string, startsAt: Date | string | null, endsAt: Date | string | null, returnDate: Date | string | null } | null | undefined): ShopVacation {
  if (!row) return { ...EMPTY_VACATION }
  const iso = (value: Date | string | null) => value ? new Date(value).toISOString() : null
  return { enabled: row.enabled, message: row.message, startsAt: iso(row.startsAt), endsAt: iso(row.endsAt), returnDate: iso(row.returnDate) }
}

// 公開資料只帶開啟中的設定，關閉的（可能留有之前填的說明）不外流
export function toPublicVacation(vacation: ShopVacation | null | undefined): ShopVacation | null {
  return vacation?.enabled ? vacation : null
}

// 後台表單：日期用日期挑選，開始日從當天 00:00 起、結束日休到當天結束（存成隔天 00:00，就是自動恢復營業的時間），期間換算沿用優惠券
export interface VacationForm {
  enabled: boolean
  message: string
  startDate: Date | string | null
  endDate: Date | string | null
  returnDate: Date | string | null
}

export function toVacationForm(vacation: ShopVacation): VacationForm {
  const period = fromCouponPeriod(vacation.startsAt, vacation.endsAt)
  return {
    enabled: vacation.enabled,
    message: vacation.message,
    startDate: period.startDate,
    endDate: period.endDate,
    returnDate: vacation.returnDate ? new Date(vacation.returnDate) : null,
  }
}

export function fromVacationForm(form: VacationForm): ShopVacation {
  const period = toCouponPeriod(form.startDate, form.endDate)
  return {
    enabled: form.enabled,
    message: form.message,
    startsAt: period.startsAt,
    endsAt: period.endsAt,
    returnDate: period.endsAt ? null : toCouponPeriod(form.returnDate, null).startsAt,
  }
}

function readDate(value: unknown, label: string): InputResult<string | null> {
  if (value === null || value === undefined || value === '') return { data: null }
  const date = new Date(typeof value === 'string' ? value : NaN)
  if (Number.isNaN(date.getTime())) return { error: `${label}格式不正確` }
  return { data: date.toISOString() }
}

// 站長儲存休假設定的欄位白名單檢查（前端送出前與 server 共用）
export function parseVacationInput(body: unknown): InputResult<ShopVacation> {
  const input = (body ?? {}) as Record<string, unknown>
  if (typeof input.enabled !== 'boolean') return { error: '休假開關格式不正確' }
  if (input.message !== undefined && input.message !== null && typeof input.message !== 'string') return { error: '休假說明格式不正確' }
  const message = ((input.message as string | null | undefined) ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
  if (message.length > VACATION_MESSAGE_MAX_LENGTH) return { error: `休假說明最多 ${VACATION_MESSAGE_MAX_LENGTH} 個字` }
  const startsAt = readDate(input.startsAt, '開始日')
  if (startsAt.error !== undefined) return startsAt
  const endsAt = readDate(input.endsAt, '結束日')
  if (endsAt.error !== undefined) return endsAt
  const returnDate = readDate(input.returnDate, '預計恢復營業日')
  if (returnDate.error !== undefined) return returnDate
  if (startsAt.data && endsAt.data && new Date(endsAt.data) <= new Date(startsAt.data)) return { error: '結束日不能早於開始日' }
  //有結束日時恢復日就是結束日隔天，不另外存預計恢復日，避免兩個日期不一致
  return { data: { enabled: input.enabled, message, startsAt: startsAt.data, endsAt: endsAt.data, returnDate: endsAt.data ? null : returnDate.data } }
}
