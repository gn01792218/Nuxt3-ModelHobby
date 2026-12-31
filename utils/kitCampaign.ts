import type { KitCampaignInput, KitPromotion } from '~/types/digitalKit'
import { KIT_GIFT_MESSAGE_MAX_LENGTH, parseKitGiftMessage } from './digitalKit'
import type { InputResult } from './modelInput'

// 數位套件「買就送」活動的共用規則（後台表單、server 檢查、前台宣傳與確認入帳送禮共用）；規則見 docs/digital-kit.md

export const KIT_CAMPAIGN_NAME_MAX_LENGTH = 30
export const KIT_CAMPAIGN_TITLE_MAX_LENGTH = 30
export const KIT_CAMPAIGN_MESSAGE_MAX_LENGTH = KIT_GIFT_MESSAGE_MAX_LENGTH
export const KIT_CAMPAIGN_LISTINGS_MAX = 200
export const KIT_CAMPAIGN_PER_ORDER_MAX = 10
export const KIT_CAMPAIGN_PER_USER_MAX = 99
// 一張訂單最多送幾盒：勾選依件數倍增時避免一次送太多
export const KIT_CAMPAIGN_ORDER_GRANT_MAX = 50
const KIT_SLUG_PATTERN = /^[a-z0-9-]{1,60}$/

type PeriodSource = { isActive?: boolean, startsAt: string | Date, endsAt: string | Date }
const time = (value: string | Date) => new Date(value).getTime()

// 活動是否進行中：啟用、已開始、未結束（endsAt 不含）
export function isKitCampaignActive(campaign: PeriodSource, now = new Date()): boolean {
    return campaign.isActive !== false && time(campaign.startsAt) <= now.getTime() && now.getTime() < time(campaign.endsAt)
}

// 站長後台列表顯示的狀態
export function getKitCampaignStatus(campaign: PeriodSource, now = new Date()): { label: string, active: boolean } {
    if (campaign.isActive === false) return { label: '已停用', active: false }
    if (time(campaign.endsAt) <= now.getTime()) return { label: '已結束', active: false }
    if (time(campaign.startsAt) > now.getTime()) return { label: '尚未開始', active: false }
    return { label: '進行中', active: true }
}

// 站長後台：還沒結束、沒停用的活動，活動商品有沒上架的就提醒（全部沒上架時前台完全不會宣傳）；不用提醒回傳 null
export function getKitCampaignListingWarning(campaign: PeriodSource & { listingIds: number[], listedCount: number }, now = new Date()): string | null {
    if (campaign.isActive === false || time(campaign.endsAt) <= now.getTime()) return null
    if (!campaign.listedCount) return '活動商品都沒有上架，前台不會宣傳，也不會有新訂單符合；請換成上架中的商品'
    const missing = campaign.listingIds.length - campaign.listedCount
    return missing > 0 ? `有 ${missing} 個活動商品已下架或售完，前台不會顯示這幾個` : null
}

// 站長後台：還沒結束、沒停用的活動，套件限量送完或快送完就提醒（remaining 是套件剩下的盒數，null 不限量）；不用提醒回傳 null
export const KIT_STOCK_LOW_THRESHOLD = 5
export function getKitCampaignStockWarning(campaign: PeriodSource, remaining: number | null, now = new Date()): string | null {
    if (remaining === null || campaign.isActive === false || time(campaign.endsAt) <= now.getTime()) return null
    if (remaining === 0) return '套件已送完：確認入帳不會再送，前台也不再宣傳；要繼續送請到下方套件「設定限量」調高'
    return remaining <= KIT_STOCK_LOW_THRESHOLD ? `套件只剩 ${remaining} 盒，送完後確認入帳不會再送、前台不再宣傳` : null
}

// 確認入帳時這筆訂單符合哪些活動：活動目前仍啟用（停用代表站長中止送禮）、訂單成立時間在期間內、含任一活動商品
// 期間只看下單時間，期間內下單、活動結束後才確認入帳的照樣送
export function matchKitCampaigns<T extends PeriodSource & { listingIds: number[] }>(campaigns: T[], order: { createdAt: string | Date, listingIds: number[] }): T[] {
    return campaigns.filter(campaign => campaign.isActive !== false
        && time(campaign.startsAt) <= time(order.createdAt)
        && time(order.createdAt) < time(campaign.endsAt)
        && campaign.listingIds.some(id => order.listingIds.includes(id)))
}

type QuantitySource = { perOrder: number, perItem: boolean, perUserLimit: number | null }

// 一張訂單要送幾盒：每張訂單幾盒（依件數倍增時乘上訂單裡活動商品的件數，單張訂單有上限），
// 再受這位買家在這個活動已拿到的份數（每人上限）與套件剩下的限量（null 不限）限制
export function getKitCampaignGrantCount(
    campaign: QuantitySource & { listingIds: number[] },
    items: { listingId: number | null, quantity: number }[],
    received: number,
    stockRemaining: number | null,
): number {
    const quantity = items.filter(item => item.listingId !== null && campaign.listingIds.includes(item.listingId)).reduce((sum, item) => sum + Math.max(0, item.quantity), 0)
    if (!quantity) return 0
    let count = Math.min(campaign.perOrder * (campaign.perItem ? quantity : 1), KIT_CAMPAIGN_ORDER_GRANT_MAX)
    if (campaign.perUserLimit !== null) count = Math.min(count, campaign.perUserLimit - received)
    if (stockRemaining !== null) count = Math.min(count, stockRemaining)
    return Math.max(0, count)
}

// 買家與站長看到的盒數說明，例如「每筆訂單送 1 盒」「每買 1 件送 2 盒，每人最多 5 盒」
export function describeKitCampaignQuantity(campaign: QuantitySource): string {
    const base = campaign.perItem ? `每買 1 件送 ${campaign.perOrder} 盒` : `每筆訂單送 ${campaign.perOrder} 盒`
    return campaign.perUserLimit !== null ? `${base}，每人最多 ${campaign.perUserLimit} 盒` : base
}

// 前台宣傳：某個商品參加的進行中活動
export function getListingKitPromotions(promotions: KitPromotion[], listingId: number, now = new Date()): KitPromotion[] {
    return promotions.filter(promotion => isKitCampaignActive(promotion, now) && promotion.listingIds.includes(listingId))
}

// 購物車／結帳：購物車裡的商品符合哪些進行中活動（同一盒套件只列一次、取最早建立的，跟 server 確認入帳時的規則相同）
export function getCartKitPromotions(promotions: KitPromotion[], listingIds: number[], now = new Date()): KitPromotion[] {
    const seen = new Set<string>()
    return promotions.filter((promotion) => {
        if (!isKitCampaignActive(promotion, now) || !promotion.listingIds.some(id => listingIds.includes(id))) return false
        if (seen.has(promotion.kitSlug)) return false
        seen.add(promotion.kitSlug)
        return true
    })
}

function readText(value: unknown, label: string, maxLength: number): InputResult<string> {
    if (typeof value !== 'string') return { error: `請填寫${label}` }
    const text = value.trim()
    if (!text) return { error: `請填寫${label}` }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001F\u007F]/.test(text)) return { error: `${label}含有不允許的字元` }
    if (Array.from(text).length > maxLength) return { error: `${label}最多 ${maxLength} 字` }
    return { data: text }
}

function readDate(value: unknown, label: string): InputResult<string> {
    const date = new Date(typeof value === 'string' ? value : NaN)
    if (Number.isNaN(date.getTime())) return { error: `請選擇${label}` }
    return { data: date.toISOString() }
}

// 站長新增/編輯活動的欄位白名單檢查（前端與 server 共用）；套件與商品是否存在由 server 另外檢查
export function parseKitCampaignInput(body: unknown): InputResult<KitCampaignInput> {
    const source = (body ?? {}) as Record<string, unknown>
    if (typeof source.kitSlug !== 'string' || !KIT_SLUG_PATTERN.test(source.kitSlug)) return { error: '請選擇要送的套件' }
    const name = readText(source.name, '名稱', KIT_CAMPAIGN_NAME_MAX_LENGTH)
    if (name.error !== undefined) return name
    const title = readText(source.title, '買家看到的活動名稱', KIT_CAMPAIGN_TITLE_MAX_LENGTH)
    if (title.error !== undefined) return title
    const message = parseKitGiftMessage(source.message)
    if (message.error !== undefined) return message
    const startsAt = readDate(source.startsAt, '開始日')
    if (startsAt.error !== undefined) return startsAt
    const endsAt = readDate(source.endsAt, '結束日')
    if (endsAt.error !== undefined) return endsAt
    if (time(endsAt.data) <= time(startsAt.data)) return { error: '結束日不能早於開始日' }

    const raw = source.listingIds
    if (!Array.isArray(raw) || !raw.length) return { error: '請選擇至少一個活動商品' }
    if (raw.length > KIT_CAMPAIGN_LISTINGS_MAX) return { error: `活動商品最多 ${KIT_CAMPAIGN_LISTINGS_MAX} 個` }
    const listingIds: number[] = []
    for (const item of raw) {
        const id = Number(item)
        if (!Number.isInteger(id) || id <= 0) return { error: '活動商品格式不正確' }
        if (!listingIds.includes(id)) listingIds.push(id)
    }

    const perOrder = Number(source.perOrder ?? 1)
    if (!Number.isInteger(perOrder) || perOrder < 1 || perOrder > KIT_CAMPAIGN_PER_ORDER_MAX) return { error: `每張訂單送的盒數要是 1～${KIT_CAMPAIGN_PER_ORDER_MAX}` }
    let perUserLimit: number | null = null
    if (source.perUserLimit !== null && source.perUserLimit !== undefined && source.perUserLimit !== '') {
        perUserLimit = Number(source.perUserLimit)
        if (!Number.isInteger(perUserLimit) || perUserLimit < 1 || perUserLimit > KIT_CAMPAIGN_PER_USER_MAX) return { error: `每人最多送的盒數要是 1～${KIT_CAMPAIGN_PER_USER_MAX}，不限請留空` }
    }

    return {
        data: {
            kitSlug: source.kitSlug,
            perOrder,
            perItem: source.perItem === true,
            perUserLimit,
            name: name.data,
            title: title.data,
            message: message.data,
            isActive: source.isActive !== false,
            startsAt: startsAt.data,
            endsAt: endsAt.data,
            listingIds,
        },
    }
}
