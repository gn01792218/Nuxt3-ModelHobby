// 洞洞樂的型別：規則在 utils/pokeGame.ts，server 流程在 server/utils/pokeGame.ts，說明見 docs/poke-game.md

// 盤面狀態：draft 準備中（可改獎品、可試玩）→ open 開放中（洞已排好，獎品不能改）→ closed 已結束（戳完或站長結束）
export const POKE_BOARD_STATUSES = ['draft', 'open', 'closed'] as const
export type PokeBoardStatus = typeof POKE_BOARD_STATUSES[number]

// 獎品種類：會員專屬優惠券、數位套件（戳中自動發出）、實體獎品（站長寄出）
export const POKE_PRIZE_TYPES = ['coupon', 'kit', 'physical'] as const
export type PokePrizeType = typeof POKE_PRIZE_TYPES[number]

// 有獎的洞的發獎狀態：granted 已自動發出、pending 實體獎品等買家下一筆實體訂單、attached 已附在訂單上等出貨、shipped 已寄出、
// forfeited 附上的訂單被買家取消或逾期未付款而作廢、issue 自動發獎失敗待站長處理、resolved 站長已處理
export const POKE_WIN_STATUSES = ['granted', 'pending', 'attached', 'shipped', 'forfeited', 'issue', 'resolved'] as const
export type PokeWinStatus = typeof POKE_WIN_STATUSES[number]
// 顯示用：待下單但已過兌換期限的實體獎品顯示為 expired（不另外存，依 redeemBy 判斷）
export type PokeWinDisplayStatus = PokeWinStatus | 'expired'

// 次數異動原因：訂單確認入帳送、訂單退款收回、戳洞扣除、站長手動發
export const POKE_CHANCE_REASONS = ['order', 'refund', 'poke', 'admin'] as const
export type PokeChanceReason = typeof POKE_CHANCE_REASONS[number]

export interface PokePrizeInput {
  tier: string
  type: PokePrizeType
  name: string
  couponId: number | null
  kitSlug: string | null
  quantity: number
  redeemBy: string | null //實體獎品的兌換期限（ISO，這個時間之前下單才寄；null 不限期）
  redeemNote: string //實體獎品給中獎者看的說明
  isGrand: boolean //大獎：主選單紅點與後台「大獎已抽完」提醒依這個判斷
}

export interface PokeBoardInput {
  name: string
  title: string
  description: string
  posterUrl: string
  holeCount: number
  perUserLimit: number | null
  prizes: PokePrizeInput[]
  lastPrize: PokePrizeInput | null //最後一洞獎（份數固定 1，不排進洞裡），null 為不設
}

// 開盤後只能改這些（獎品與洞數已經排進洞裡）
// 獎品的兌換期限與說明開盤後也能改（例如延長期限）；最後一洞獎在送出前都能新增、修改或拿掉（undefined 代表不改）
export type PokeBoardOpenEditableInput = Pick<PokeBoardInput, 'name' | 'title' | 'description' | 'posterUrl' | 'perUserLimit'> & {
  prizeRedeems: { id: number, redeemBy: string | null, redeemNote: string }[]
  lastPrize?: PokePrizeInput | null
}

export interface PokeSettingsInput {
  enabled: boolean
  spendPerChance: number | null
  buyEnabled: boolean //金錢加購（付多少拿回同額購物金＋1 次）
  buyPrice: number
  buyMaxPerOrder: number
}

// 站長手動發次數
export interface PokeChanceGrantInput {
  userIds: string[]
  amount: number
  note: string
}

// ---------- 前台 ----------

// 會員看到的獎項：剩餘數量依已戳開的洞計算
export interface PublicPokePrize {
  id: number
  tier: string
  type: PokePrizeType
  name: string
  quantity: number
  remaining: number
  redeemBy: string | null
  redeemNote: string
  isGrand: boolean
  isBoost: boolean //開盤後加碼的
  isLastHole: boolean //最後一洞獎（不在洞裡，remaining 為 0 代表已送出）
}

// 隨訂單一起寄出的洞洞樂獎品（結帳頁預告、訂單明細、站長訂單管理）
export interface PokeOrderPrize {
  holeId: number
  tier: string
  name: string
  redeemNote: string
}

// 會員等著隨下一筆實體訂單寄出的獎品：頭像選單、商店與購物車的提醒
export interface PokePendingPrizes {
  count: number
  nearestRedeemBy: string | null //最快到期的兌換期限
}

// 已戳開的洞：prizeId 為 null 是銘謝惠顧；還沒戳的洞不回任何資訊
export interface PokeOpenedHole {
  position: number
  prizeId: number | null
}

export interface PublicPokeBoard {
  id: number
  title: string
  description: string
  posterUrl: string
  holeCount: number
  perUserLimit: number | null
  status: PokeBoardStatus
  openedAt: string | null
  prizes: PublicPokePrize[]
  opened: PokeOpenedHole[]
  recentWins: number[] //最近開出的獎項 id（新的在前，不含銘謝惠顧）
}

// 主選單紅點用：開放中的盤是否快戳完（所有訪客相同，可走 CDN 快取）
export interface PokeNavStatus {
  almostDone: boolean
}

// 洞洞樂頁：功能沒開放或沒有盤面時 board 為 null；spendPerChance 給「消費滿額送次數」的說明
export interface PokePageData {
  board: PublicPokeBoard | null
  spendPerChance: number | null
}

// 登入者的狀態：剩餘次數（可能是負數）、這一盤戳了幾洞、Email 是否已驗證
export interface MyPokeStatus {
  balance: number
  pokedOnBoard: number
  emailVerified: boolean
}

// 戳洞結果
export interface PokeResult {
  position: number
  prize: PublicPokePrize | null
  status: PokeWinStatus | null
  kitGiftId: number | null
  lastPrize: { prize: PublicPokePrize, status: PokeWinStatus, kitGiftId: number | null } | null //戳開最後一洞另外得到的獎
  balance: number
  board: PublicPokeBoard
}

// 會員戳中的獎品（我的禮物頁）
export interface MyPokeWin {
  holeId: number
  boardTitle: string
  tier: string
  name: string
  type: PokePrizeType
  status: PokeWinDisplayStatus
  redeemBy: string | null
  redeemNote: string
  orderNo: string | null //附在哪一筆訂單（買家自己的訂單）
  pokedAt: string
  resolvedAt: string | null
}

// ---------- 站長 ----------

export interface AdminPokePrize extends PokePrizeInput {
  id: number
  isBoost: boolean
  isLastHole: boolean
  won: number //已被戳中幾個
  issue: string | null //現在自動發會失敗的原因（券停用、套件送完等），開盤前提醒站長
}

export interface AdminPokeBoard {
  id: number
  name: string
  title: string
  description: string
  posterUrl: string
  holeCount: number
  perUserLimit: number | null
  status: PokeBoardStatus
  openedAt: string | null
  closedAt: string | null
  createdAt: string
  prizes: AdminPokePrize[] //含加碼與最後一洞獎（看 isBoost、isLastHole）
  lastPrizeAwarded: boolean //最後一洞獎已送出，不能再改
  pokedCount: number
  todoCount: number //自動發獎失敗待處理
}

export interface AdminPokeWin {
  holeId: number
  position: number
  userId: string
  email: string
  nickname: string
  tier: string
  prizeName: string
  type: PokePrizeType
  status: PokeWinDisplayStatus
  issue: string | null
  redeemBy: string | null
  orderNo: string | null //附在哪一筆訂單
  pokedAt: string
  resolvedAt: string | null
}

export interface PokeChoices {
  kits: { slug: string, title: string, remaining: number | null }[]
  coupons: { id: number, name: string, title: string, issue: string | null }[]
}

export interface PokeChanceGrantResult {
  granted: number
  unavailableUsers: number
}
