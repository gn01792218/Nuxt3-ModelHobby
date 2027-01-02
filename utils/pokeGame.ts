import type { InputResult } from './modelInput'
import { isManagedImageUrl, MANAGED_IMAGE_URL_MAX_LENGTH, type ManagedImageSpec } from './managedImage'
import { isUuid } from './uuid'
import { POKE_BUY_MAX_PER_ORDER_MAX, POKE_BUY_PRICE_MAX } from './storeCredit'
import { OrderStatus } from '~/types/order'
import {
  POKE_PRIZE_TYPES,
  type MyPokeStatus, type PokeBoardInput, type PokeBoardOpenEditableInput, type PokeBoardStatus, type PokeChanceGrantInput, type PokeOpenedHole,
  type PokePrizeInput, type PokePrizeType, type PublicPokeBoard, type PokeSettingsInput, type PokeWinDisplayStatus, type PokeWinStatus, type PublicPokePrize,
} from '~/types/pokeGame'

// 洞洞樂的規則與輸入檢查：前端與 server 共用（有測試）；說明見 docs/poke-game.md

export const POKE_HOLE_MIN = 10
export const POKE_HOLE_MAX = 100
export const POKE_PRIZES_MAX = 20
export const POKE_NAME_MAX_LENGTH = 40
export const POKE_TITLE_MAX_LENGTH = 30
export const POKE_DESCRIPTION_MAX_LENGTH = 200
export const POKE_TIER_MAX_LENGTH = 10
export const POKE_PRIZE_NAME_MAX_LENGTH = 30
export const POKE_REDEEM_NOTE_MAX_LENGTH = 100
const POKE_REDEEM_MAX_DAYS = 3 * 366 //兌換期限最遠三年
export const POKE_SPEND_PER_CHANCE_MAX = 1_000_000
export const POKE_CHANCE_GRANT_MAX = 50 //站長一次手動發給每人的次數上限
export const POKE_CHANCE_GRANT_USERS_MAX = 100
export const POKE_CHANCE_NOTE_MAX_LENGTH = 100
export const POKE_PAGE_PATH = '/poke'
export const POKE_RECENT_WINS_MAX = 8 //盤面上「最近開出」跑馬燈最多幾個獎
export const POKE_MOTIF_COUNT = 14 //盤面格子上的小圖案種類（components/Poke/Motif.vue）
export const POKE_ALMOST_DONE_RATIO = 0.2 //剩下不到兩成的洞而且大獎還在時，主選單的洞洞樂亮紅點
export const POKE_LAST_HOLE_POSITION = -1 //最後一洞獎記成這個位置的虛擬洞（不在盤面上）
export const POKE_LAST_PRIZE_DEFAULT_TIER = '最後一洞賞'
export const POKE_BOOSTS_MAX = 10 //一盤開盤後最多加碼幾次

// 公開盤面的快取：每戳一洞就清，存活時間很短（清除與重新寫入交錯時最多舊這麼久）；key 也是 Netlify CDN 的 tag
export const POKE_BOARD_CACHE_KEY = 'poke-board'
export const POKE_BOARD_CACHE_MAX_AGE_MS = 5000
// 即時更新：盤面變動時 server 在 Supabase Realtime 的公開頻道廣播通知，前端收到後重讀盤面（訊息只當通知，不採用內容）
export const POKE_REALTIME_TOPIC = 'poke-board'
export const POKE_REALTIME_EVENT = 'changed'
export const POKE_REFRESH_JITTER_MS = 1500 //收到通知後隨機延遲再重讀，錯開所有人同時打 API
export const POKE_REFRESH_MIN_INTERVAL_MS = 2000 //兩次重讀至少間隔，擋住大量假通知
export const POKE_FALLBACK_REFRESH_MS = 60_000 //連線斷掉時的保底：頁面在前景時每分鐘重讀一次

export const POKE_BOARD_STATUS_LABELS: Record<PokeBoardStatus, string> = { draft: '準備中', open: '開放中', closed: '已結束' }
export const POKE_PRIZE_TYPE_LABELS: Record<PokePrizeType, string> = { coupon: '優惠券', kit: '數位套件', physical: '實體獎品' }
export const POKE_WIN_STATUS_LABELS: Record<PokeWinDisplayStatus, string> = {
  granted: '已發出', pending: '下一筆訂單一起寄', attached: '隨訂單寄送中', shipped: '已寄出', forfeited: '已作廢（訂單取消）', issue: '待站長處理', resolved: '已處理', expired: '已過兌換期限',
}
export const POKE_MISS_LABEL = '銘謝惠顧'

// 開放中、還有洞、剩下不到 POKE_ALMOST_DONE_RATIO 的洞（主選單紅點另外要大獎還在，見 hasPokeGrandPrizeLeft）
export function isPokeBoardAlmostDone(holeCount: number, openedCount: number): boolean {
  const left = holeCount - openedCount
  return left > 0 && left <= Math.max(1, Math.ceil(holeCount * POKE_ALMOST_DONE_RATIO))
}

// 大獎還在（不算最後一洞獎）：有勾大獎的看大獎，都沒勾時看任何獎品；主選單紅點要大獎還在才亮，避免把人叫回來只剩小獎
export function hasPokeGrandPrizeLeft(prizes: Pick<PublicPokePrize, 'isGrand' | 'isLastHole' | 'remaining'>[]): boolean {
  const regular = prizes.filter(prize => !prize.isLastHole)
  const grand = regular.filter(prize => prize.isGrand)
  return (grand.length ? grand : regular).some(prize => prize.remaining > 0)
}

// 主選單紅點：開放中、快戳完了、大獎還在（server 的 /api/poke/status 與洞洞樂頁讀到盤面時共用）
export function isPokeNavDotOn(board: Pick<PublicPokeBoard, 'status' | 'holeCount' | 'opened' | 'prizes'> | null): boolean {
  return !!board && board.status === 'open' && isPokeBoardAlmostDone(board.holeCount, board.opened.length) && hasPokeGrandPrizeLeft(board.prizes)
}

// 站長後台提醒：有勾大獎、而且大獎全部被戳走了（可以加碼或結束這一盤）
export function arePokeGrandPrizesGone(prizes: { isGrand: boolean, isLastHole: boolean, quantity: number, won: number }[]): boolean {
  const grand = prizes.filter(prize => prize.isGrand && !prize.isLastHole)
  return grand.length > 0 && grand.every(prize => prize.won >= prize.quantity)
}

// 銘謝惠顧的洞：一開始有幾個（洞數減去一般獎品份數）、還沒戳開的剩幾個（加碼最多放這麼多）
export function countPokeMissHoles(holeCount: number, prizes: { isLastHole: boolean, quantity: number }[]): number {
  return holeCount - prizes.filter(prize => !prize.isLastHole).reduce((sum, prize) => sum + prize.quantity, 0)
}
export function countPokeUnopenedMisses(board: { holeCount: number, pokedCount: number, prizes: { isLastHole: boolean, quantity: number, won: number }[] }): number {
  const prizesLeft = board.prizes.filter(prize => !prize.isLastHole).reduce((sum, prize) => sum + Math.max(0, prize.quantity - prize.won), 0)
  return Math.max(0, board.holeCount - board.pokedCount - prizesLeft)
}

// 最近開出的獎（新的在前，不含銘謝惠顧）：只回獎項 id，不回誰戳的、什麼時候戳的
export function pickRecentPokeWins(holes: { prizeId: number | null, pokedAt: Date | null }[], max = POKE_RECENT_WINS_MAX): number[] {
  return holes
    .filter((hole): hole is { prizeId: number, pokedAt: Date } => hole.prizeId !== null && hole.pokedAt !== null)
    .sort((a, b) => b.pokedAt.getTime() - a.pokedAt.getTime())
    .slice(0, max)
    .map(hole => hole.prizeId)
}

// 海報圖：站長上傳，server 裁成橫式
export const POKE_POSTER_FILE_PREFIX = 'poke_poster_'
export const POKE_POSTER_SPEC: ManagedImageSpec = { label: '海報圖', hint: '顯示在盤面上方，會裁成 1200×500（橫式 12:5）', width: 1200, height: 500, fit: 'cover', format: 'webp' }
export function isPokePosterUrl(url: string): boolean {
  return isManagedImageUrl(POKE_POSTER_FILE_PREFIX, url)
}

function readText(value: unknown, label: string, maxLength: number, required: boolean): InputResult<string> {
  if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
  const text = (value ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').trim()
  if (required && !text) return { error: `請填寫${label}` }
  if (text.length > maxLength) return { error: `${label}最多 ${maxLength} 個字` }
  return { data: text }
}

function readInt(value: unknown, label: string, min: number, max: number): InputResult<number> {
  if (typeof value !== 'number' || !Number.isInteger(value)) return { error: `請填寫${label}（整數）` }
  if (value < min || value > max) return { error: `${label}要在 ${min}～${max} 之間` }
  return { data: value }
}

function readOptionalInt(value: unknown, label: string, min: number, max: number): InputResult<number | null> {
  if (value === null || value === undefined || value === '') return { data: null }
  return readInt(value, label, min, max)
}

function readPosterUrl(value: unknown): InputResult<string> {
  if (value === undefined || value === null || value === '') return { data: '' }
  if (typeof value !== 'string' || value.length > MANAGED_IMAGE_URL_MAX_LENGTH || !isPokePosterUrl(value)) return { error: '海報圖網址不正確，請重新上傳' }
  return { data: value }
}

function parsePrize(source: Record<string, unknown>, index: number | string): InputResult<PokePrizeInput> {
  const label = typeof index === 'number' ? `第 ${index + 1} 個獎項` : index
  const tier = readText(source.tier, `${label}的獎項名稱`, POKE_TIER_MAX_LENGTH, true)
  if (tier.error !== undefined) return tier
  if (!POKE_PRIZE_TYPES.includes(source.type as PokePrizeType)) return { error: `${label}的獎品種類不正確` }
  const type = source.type as PokePrizeType
  const name = readText(source.name, `${label}的獎品名稱`, POKE_PRIZE_NAME_MAX_LENGTH, true)
  if (name.error !== undefined) return name
  const quantity = readInt(source.quantity, `${label}的數量`, 1, POKE_HOLE_MAX)
  if (quantity.error !== undefined) return quantity
  let couponId: number | null = null
  let kitSlug: string | null = null
  if (type === 'coupon') {
    if (typeof source.couponId !== 'number' || !Number.isInteger(source.couponId) || source.couponId <= 0) return { error: `${label}請選擇優惠券` }
    couponId = source.couponId
  }
  if (type === 'kit') {
    if (typeof source.kitSlug !== 'string' || !/^[a-z0-9-]{1,60}$/.test(source.kitSlug)) return { error: `${label}請選擇數位套件` }
    kitSlug = source.kitSlug
  }
  //兌換期限與說明只給實體獎品
  const redeem = type === 'physical' ? parsePrizeRedeem(source, label) : { data: { redeemBy: null, redeemNote: '' } }
  if (redeem.error !== undefined) return redeem
  return { data: { tier: tier.data, type, name: name.data, couponId, kitSlug, quantity: quantity.data, ...redeem.data, isGrand: source.isGrand === true } }
}

// 最後一洞獎：份數固定 1、不算大獎；沒設（null、undefined）回 null
function parseLastPrize(value: unknown): InputResult<PokePrizeInput | null> {
  if (value === null || value === undefined) return { data: null }
  if (typeof value !== 'object') return { error: '最後一洞獎格式不正確' }
  const prize = parsePrize({ ...(value as Record<string, unknown>), quantity: 1 }, '最後一洞獎')
  if (prize.error !== undefined) return prize
  return { data: { ...prize.data, isGrand: false } }
}

// 開盤後加碼：一個新獎項（數量另外在 server 檢查不能超過剩下的銘謝惠顧洞數）
export function parsePokeBoostInput(body: unknown): InputResult<PokePrizeInput> {
  return parsePrize((body ?? {}) as Record<string, unknown>, '加碼獎項')
}

// 實體獎品的兌換期限（ISO 字串，前端把選的日期換成隔天 00:00，跟優惠券期限同一套）與說明
function parsePrizeRedeem(source: Record<string, unknown>, label: string): InputResult<{ redeemBy: string | null, redeemNote: string }> {
  const note = readText(source.redeemNote, `${label}的兌換說明`, POKE_REDEEM_NOTE_MAX_LENGTH, false)
  if (note.error !== undefined) return note
  if (source.redeemBy === null || source.redeemBy === undefined || source.redeemBy === '') return { data: { redeemBy: null, redeemNote: note.data } }
  const date = typeof source.redeemBy === 'string' && source.redeemBy.length <= 40 ? new Date(source.redeemBy) : null
  if (!date || Number.isNaN(date.getTime())) return { error: `${label}的兌換期限格式不正確` }
  if (date.getTime() > Date.now() + POKE_REDEEM_MAX_DAYS * 86_400_000) return { error: `${label}的兌換期限最遠三年` }
  return { data: { redeemBy: date.toISOString(), redeemNote: note.data } }
}

// 開盤後也能改的欄位
export function parsePokeBoardOpenEditableInput(body: unknown): InputResult<PokeBoardOpenEditableInput> {
  const source = (body ?? {}) as Record<string, unknown>
  const name = readText(source.name, '名稱', POKE_NAME_MAX_LENGTH, true)
  if (name.error !== undefined) return name
  const title = readText(source.title, '盤面標題', POKE_TITLE_MAX_LENGTH, true)
  if (title.error !== undefined) return title
  const description = readText(source.description, '說明', POKE_DESCRIPTION_MAX_LENGTH, false)
  if (description.error !== undefined) return description
  const posterUrl = readPosterUrl(source.posterUrl)
  if (posterUrl.error !== undefined) return posterUrl
  const perUserLimit = readOptionalInt(source.perUserLimit, '每人最多戳幾洞', 1, POKE_HOLE_MAX)
  if (perUserLimit.error !== undefined) return perUserLimit
  //實體獎品的兌換期限與說明（開盤後也能改）；沒送就不改
  const prizeRedeems: PokeBoardOpenEditableInput['prizeRedeems'] = []
  if (source.prizeRedeems !== undefined) {
    if (!Array.isArray(source.prizeRedeems) || source.prizeRedeems.length > POKE_PRIZES_MAX + POKE_BOOSTS_MAX + 1) return { error: '獎品兌換設定格式不正確' }
    for (const [index, item] of source.prizeRedeems.entries()) {
      const row = (item ?? {}) as Record<string, unknown>
      if (typeof row.id !== 'number' || !Number.isInteger(row.id) || row.id <= 0) return { error: '獎品兌換設定格式不正確' }
      const redeem = parsePrizeRedeem(row, `第 ${index + 1} 個獎項`)
      if (redeem.error !== undefined) return redeem
      prizeRedeems.push({ id: row.id, ...redeem.data })
    }
  }
  const lastPrize = parseLastPrize(source.lastPrize)
  if (lastPrize.error !== undefined) return lastPrize
  return {
    data: {
      name: name.data, title: title.data, description: description.data, posterUrl: posterUrl.data, perUserLimit: perUserLimit.data, prizeRedeems,
      ...(source.lastPrize === undefined ? {} : { lastPrize: lastPrize.data }),
    },
  }
}

// 新增／編輯準備中的盤面：獎品合計不能超過洞數，剩下的洞是銘謝惠顧
export function parsePokeBoardInput(body: unknown): InputResult<PokeBoardInput> {
  const source = (body ?? {}) as Record<string, unknown>
  const base = parsePokeBoardOpenEditableInput(source)
  if (base.error !== undefined) return base
  const holeCount = readInt(source.holeCount, '洞數', POKE_HOLE_MIN, POKE_HOLE_MAX)
  if (holeCount.error !== undefined) return holeCount
  if (base.data.perUserLimit !== null && base.data.perUserLimit > holeCount.data) return { error: '每人最多戳幾洞不能超過洞數' }
  if (!Array.isArray(source.prizes) || !source.prizes.length) return { error: '請至少設定一個獎項' }
  if (source.prizes.length > POKE_PRIZES_MAX) return { error: `獎項最多 ${POKE_PRIZES_MAX} 個` }
  const prizes: PokePrizeInput[] = []
  for (const [index, item] of source.prizes.entries()) {
    const prize = parsePrize((item ?? {}) as Record<string, unknown>, index)
    if (prize.error !== undefined) return prize
    prizes.push(prize.data)
  }
  const total = prizes.reduce((sum, prize) => sum + prize.quantity, 0)
  if (total > holeCount.data) return { error: `獎品合計 ${total} 個，超過洞數 ${holeCount.data}，請增加洞數或減少獎品` }
  const { prizeRedeems: _prizeRedeems, lastPrize, ...boardFields } = base.data
  return { data: { ...boardFields, holeCount: holeCount.data, prizes, lastPrize: lastPrize ?? null } }
}

export function parsePokeSettingsInput(body: unknown): InputResult<PokeSettingsInput> {
  const source = (body ?? {}) as Record<string, unknown>
  if (typeof source.enabled !== 'boolean') return { error: '開放設定格式不正確' }
  const spend = readOptionalInt(source.spendPerChance, '每滿幾元送 1 次', 1, POKE_SPEND_PER_CHANCE_MAX)
  if (spend.error !== undefined) return spend
  if (typeof source.buyEnabled !== 'boolean') return { error: '金錢加購設定格式不正確' }
  const buyPrice = readInt(source.buyPrice, '加購一次的價格', 1, POKE_BUY_PRICE_MAX)
  if (buyPrice.error !== undefined) return buyPrice
  const buyMax = readInt(source.buyMaxPerOrder, '每筆最多加購幾次', 1, POKE_BUY_MAX_PER_ORDER_MAX)
  if (buyMax.error !== undefined) return buyMax
  return { data: { enabled: source.enabled, spendPerChance: spend.data, buyEnabled: source.buyEnabled, buyPrice: buyPrice.data, buyMaxPerOrder: buyMax.data } }
}

export function parsePokeChanceGrantInput(body: unknown): InputResult<PokeChanceGrantInput> {
  const source = (body ?? {}) as Record<string, unknown>
  if (!Array.isArray(source.userIds) || !source.userIds.length) return { error: '請選擇要發送的會員' }
  if (source.userIds.length > POKE_CHANCE_GRANT_USERS_MAX) return { error: `一次最多發給 ${POKE_CHANCE_GRANT_USERS_MAX} 位會員` }
  if (!source.userIds.every(isUuid)) return { error: '會員資料不正確，請重新整理後再試' }
  const amount = readInt(source.amount, '次數', 1, POKE_CHANCE_GRANT_MAX)
  if (amount.error !== undefined) return amount
  const note = readText(source.note, '備註', POKE_CHANCE_NOTE_MAX_LENGTH, false)
  if (note.error !== undefined) return note
  return { data: { userIds: [...new Set(source.userIds as string[])], amount: amount.data, note: note.data } }
}

// 訂單送幾次：商品金額（扣掉優惠、不含運費）每滿 spendPerChance 元送 1 次
export function getOrderPokeAmount(order: { itemsTotal: number, discount: number }): number {
  return Math.max(0, order.itemsTotal - order.discount)
}
export function countOrderPokeChances(amount: number, spendPerChance: number | null): number {
  if (!spendPerChance || spendPerChance <= 0 || amount <= 0) return 0
  return Math.floor(amount / spendPerChance)
}

// 結帳／訂單頁的提示：「確認入帳後可獲得 N 次洞洞樂」；不送或送 0 次時回 null，差多少到下一次也一起算
export function describeOrderPokeChances(amount: number, spendPerChance: number | null): { chances: number, toNext: number } | null {
  if (!spendPerChance || spendPerChance <= 0) return null
  const chances = countOrderPokeChances(amount, spendPerChance)
  return { chances, toNext: spendPerChance - (Math.max(0, amount) % spendPerChance) }
}

// 排盤：把每個獎品依數量放進洞裡，其餘是銘謝惠顧（null），再用 Fisher–Yates 洗牌；
// randomInt(max) 回傳 0～max-1 的整數：server 用 crypto.randomInt，站長試玩用 Math.random
export function buildPokeLayout(prizes: { id: number, quantity: number }[], holeCount: number, randomInt: (max: number) => number): (number | null)[] {
  const layout: (number | null)[] = prizes.flatMap(prize => Array.from({ length: prize.quantity }, () => prize.id))
  if (layout.length > holeCount) throw new Error('獎品數量超過洞數')
  while (layout.length < holeCount) layout.push(null)
  for (let i = layout.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[layout[i], layout[j]] = [layout[j]!, layout[i]!]
  }
  return layout
}

// 會員看到的獎項與剩餘數量（依已戳開的洞計算）
// opened 要包含最後一洞獎的虛擬洞，最後一洞獎的剩餘數量才會是 0
export function toPublicPokePrizes(prizes: { id: number, tier: string, type: string, name: string, quantity: number, redeemBy: Date | string | null, redeemNote: string, isGrand: boolean, isBoost: boolean, isLastHole: boolean }[], opened: PokeOpenedHole[]): PublicPokePrize[] {
  const won = new Map<number, number>()
  for (const hole of opened) if (hole.prizeId !== null) won.set(hole.prizeId, (won.get(hole.prizeId) ?? 0) + 1)
  return prizes.map(prize => ({
    id: prize.id,
    tier: prize.tier,
    type: prize.type as PokePrizeType,
    name: prize.name,
    quantity: prize.quantity,
    remaining: Math.max(0, prize.quantity - (won.get(prize.id) ?? 0)),
    redeemBy: prize.redeemBy ? new Date(prize.redeemBy).toISOString() : null,
    redeemNote: prize.redeemNote,
    isGrand: prize.isGrand,
    isBoost: prize.isBoost,
    isLastHole: prize.isLastHole,
  }))
}

// 戳中後一開始的發獎狀態：券與套件自動發出，實體獎品等買家下一筆訂單一起寄出
export function getInitialPokeWinStatus(type: PokePrizeType): PokeWinStatus {
  return type === 'physical' ? 'pending' : 'granted'
}

// 站長還要處理的中獎：自動發獎失敗（實體獎品會自動附在買家下一筆訂單，跟著訂單出貨）
export function isPokeWinTodo(status: string | null): boolean {
  return status === 'issue'
}

// 站長手動標記：實體獎品另外寄出（等下單或已附在訂單上）→ 已寄出、待處理 → 已處理；其他狀態不能再標記
export function getPokeWinResolvedStatus(status: string | null): PokeWinStatus | null {
  if (status === 'pending' || status === 'attached') return 'shipped'
  if (status === 'issue') return 'resolved'
  return null
}

// 中獎名單的「標記」按鈕：顯示為已過期的還是等下單的實體獎品，站長仍可另外寄出
export function canResolvePokeWin(status: PokeWinDisplayStatus): boolean {
  return status === 'expired' || getPokeWinResolvedStatus(status) !== null
}

// 實體獎品過了兌換期限（redeemBy 是期限隔天 00:00，不含當下）
export function isPokePrizeExpired(redeemBy: Date | string | null, now: Date = new Date()): boolean {
  return !!redeemBy && new Date(redeemBy).getTime() <= now.getTime()
}

// 顯示用狀態：還在等下單、但已過兌換期限的顯示為已過期
export function getPokeWinDisplayStatus(status: PokeWinStatus, redeemBy: Date | string | null, now: Date = new Date()): PokeWinDisplayStatus {
  return status === 'pending' && isPokePrizeExpired(redeemBy, now) ? 'expired' : status
}

// 兌換期限的最後一天（台灣時間），例如 2027/03/31；畫面與通知信共用（各版本 ICU 的空白統一成一般空白）
export function formatPokeRedeemDate(redeemBy: Date | string): string {
  return new Date(new Date(redeemBy).getTime() - 1)
    .toLocaleDateString('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' })
    .replace(/\s/g, ' ')
}

// 實體獎品怎麼拿：下一筆實體訂單一起寄出，有期限時寫上期限
export function describePokePhysicalRedeem(redeemBy: Date | string | null): string {
  const deadline = redeemBy ? `請於 ${formatPokeRedeemDate(redeemBy)}（含當天）前下單，` : ''
  return `${deadline}下一筆需要寄送或面交的訂單會自動附上這個獎品一起寄出，不另收運費（數位套件訂單除外）。`
}

// 訂單上附的洞洞樂獎品清單標題：取消的訂單只會留下作廢的（站長取消或退款會退回等下一筆訂單），出貨後留下的都是已寄出；站長畫面提醒出貨時一起包
const POKE_PRIZE_SHIPPED_ORDER_STATUSES = [OrderStatus.已出貨, OrderStatus.已到店, OrderStatus.已完成, OrderStatus.已退款]
export function isOrderPokePrizeToShip(status: OrderStatus): boolean {
  return status !== OrderStatus.已取消 && !POKE_PRIZE_SHIPPED_ORDER_STATUSES.includes(status)
}
export function describeOrderPokePrizes(status: OrderStatus, forOwner = false): string {
  if (status === OrderStatus.已取消) return '這筆訂單附上的洞洞樂獎品已作廢'
  if (!isOrderPokePrizeToShip(status)) return '洞洞樂獎品已隨這筆訂單寄出'
  return forOwner ? '隨單附贈洞洞樂獎品（出貨時記得一起包）' : '洞洞樂獎品會跟這筆訂單一起寄出'
}

// 戳中實體獎品的通知信（純文字）：戳中什麼、兌換期限與說明、下一筆訂單一起寄出，附商店與我的禮物連結
export function buildPokePrizeMail(input: { brand: string, boardTitle: string, tier: string, name: string, redeemBy: Date | string | null, redeemNote: string, shopUrl: string, giftsUrl: string }): { subject: string, text: string } {
  const oneLine = (text: string) => text.replace(/[\r\n\u0000-\u001F\u007F]+/g, ' ').trim()
  return {
    subject: oneLine(`【${input.brand}】洞洞樂戳中${input.tier}：${input.name}`),
    text: [
      oneLine(`恭喜你在洞洞樂「${input.boardTitle}」戳中${input.tier}：${input.name}！`),
      '',
      describePokePhysicalRedeem(input.redeemBy),
      ...(input.redeemNote ? [oneLine(`獎品說明：${input.redeemNote}`)] : []),
      '',
      `去商店挑一件，獎品一起寄給你：${input.shopUrl}`,
      `查看獎品進度：${input.giftsUrl}`,
    ].join('\n'),
  }
}

// 目前不能戳的原因（前端提示與 server 檢查共用）；null 代表可以戳
export function getPokeBlocker(status: Pick<MyPokeStatus, 'balance' | 'pokedOnBoard' | 'emailVerified'>, perUserLimit: number | null): string | null {
  if (!status.emailVerified) return '請先完成 Email 驗證才能戳洞'
  if (perUserLimit !== null && status.pokedOnBoard >= perUserLimit) return `這一盤每人最多戳 ${perUserLimit} 洞，你已經戳滿了，等下一盤吧`
  if (status.balance < 0) return `你的戳洞次數目前是 ${status.balance}（退款收回），之後消費送的次數會先補回`
  if (status.balance < 1) return '沒有戳洞次數了，消費滿額就能獲得'
  return null
}

// 盤面欄數：洞少的排寬一點、洞多的排密一點；手機上最多 7 欄，避免洞太小戳不到
export function getPokeGridColumns(holeCount: number, narrow: boolean): number {
  // 電腦最多 10 欄、8 排；手機最多 8 欄（洞少時 5 欄）、12 排；範圍內挑最後一排最滿的，一樣滿就挑欄數多的
  const max = narrow ? (holeCount <= 20 ? 5 : 8) : 10
  const maxRows = narrow ? 12 : 8
  const min = Math.min(max, Math.max(4, Math.ceil(holeCount / maxRows)))
  let best = max
  let bestEmpty = Infinity
  for (let columns = max; columns >= min; columns--) {
    const empty = Math.ceil(holeCount / columns) * columns - holeCount
    if (empty < bestEmpty) {
      best = columns
      bestEmpty = empty
    }
  }
  return best
}
