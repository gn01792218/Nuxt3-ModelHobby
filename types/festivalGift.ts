import type { CouponSummary } from './coupon'
import type { DigitalKitSummary } from './digitalKit'

// 節慶禮（例如新年禮）：站長設定期間與可領的數位套件、會員專屬優惠券，Email 已驗證的會員在領取頁自己領；規則見 docs/festival-gift.md

// 領取方式：one 只能選一個、all 全部一起領
export const FESTIVAL_GIFT_MODES = ['one', 'all'] as const
export type FestivalGiftMode = typeof FESTIVAL_GIFT_MODES[number]

// 選項代碼：「kit:套件 slug」或「coupon:優惠券 id」（領取時帶這個，server 再對照活動設定）
export type FestivalGiftOptionKey = `kit:${string}` | `coupon:${number}`

export interface FestivalGiftInput {
    slug: string // 領取頁網址代碼 /gift/<slug>
    name: string // 只有站長看得到
    title: string // 會員看到的活動名稱
    description: string // 領取頁的說明
    message: string // 寫進數位套件禮物的祝福
    mode: FestivalGiftMode
    kitSlugs: string[]
    couponIds: number[]
    isActive: boolean
    startsAt: string // 含
    endsAt: string // 不含
}

// 站長後台
export interface AdminFestivalGiftOption {
    key: FestivalGiftOptionKey
    label: string
    claimed: number // 領走幾份
    issue: string | null // 目前不能領的原因（套件下架或送完、券停用或過期），null 可以領
}

export interface AdminFestivalGift extends FestivalGiftInput {
    id: number
    claimCount: number
    options: AdminFestivalGiftOption[]
    createdAt: string
}

export interface AdminFestivalGiftClaim {
    id: number
    userId: string
    email: string
    nickname: string
    accountName: string //登入帳號帶的名稱（例如 Google 名稱），沒有或帳號已刪除為空字串
    items: string[] // 領到的東西（套件名稱、券名稱）
    optionKeys: FestivalGiftOptionKey[] // 領到的選項，站長依選項篩選領取紀錄用
    createdAt: string
}

// 前台：首頁與商店的橫幅（走公開快取，只帶公開欄位）
export interface FestivalGiftBanner {
    slug: string
    title: string
    description: string
    kitSlugs: string[] // 顯示封繪用
    couponCount: number
    startsAt: string
    endsAt: string
}

// 前台領取頁的選項（不含剩下幾盒、券的已用次數）
export type FestivalGiftOption =
    | { key: FestivalGiftOptionKey, type: 'kit', kit: DigitalKitSummary, limited: boolean, available: boolean, reason: string | null }
    | { key: FestivalGiftOptionKey, type: 'coupon', coupon: CouponSummary, available: boolean, reason: string | null }

export interface FestivalGiftDetail {
    slug: string
    title: string
    description: string
    mode: FestivalGiftMode
    startsAt: string
    endsAt: string
    status: 'upcoming' | 'active' | 'ended'
    options: FestivalGiftOption[]
}

// 登入者在這個活動的狀態：claimed 有值代表領過（只能領一次）
export interface MyFestivalGiftStatus {
    emailVerified: boolean
    claimed: (FestivalGiftClaimResult & { createdAt: string }) | null
    ownedCouponIds: number[] // 已經有的會員專屬券（選項標示「你已經有這張券」）
}

export interface FestivalGiftClaimResult {
    kitGiftIds: number[]
    kitSlugs: string[] // 跟 kitGiftIds 一一對應：領到、目前還在的套件（點套件直接進那一份、推薦商店的其他套件時排除）
    couponIds: number[]
    items: string[]
}

// 頭像提示：進行中、還沒領的節慶禮
export interface UnclaimedFestivalGift {
    slug: string
    title: string
    endsAt: string
}

// 登入者已經領過的進行中活動：kitGiftIds 是從這個活動領到、目前還在的套件禮物（橫幅直接連到那一盒）
export interface ClaimedFestivalGift {
    slug: string
    kitGiftIds: number[]
    kitSlugs: string[] // 跟 kitGiftIds 一一對應：每份禮物是哪一盒（領取頁點套件直接進那一份）
}

// 登入者在進行中活動的領取狀況：頭像提示讀 unclaimed，橫幅依 claimed 把領過的縮成一行
export interface MyFestivalGiftNotice {
    unclaimed: UnclaimedFestivalGift[]
    claimed: ClaimedFestivalGift[]
}
