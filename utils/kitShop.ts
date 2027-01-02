import type { DigitalKit, ShopKit } from "~/types/digitalKit"
import type { InputResult } from "./modelInput"
import { MAX_HELD_ITEM_QUANTITY, ORDER_NOTE_MAX_LENGTH, cleanOrderText } from "./order"
import { getKitJointParts, toKitSummary } from "./digitalKit"
import { readCoinAmount } from "./coin"

// 數位套件販售的共用規則（商店商品頁、結帳、後台販售設定與 server 檢查共用）；規則見 docs/digital-kit.md「販售」

// 商店的數位套件商品頁
export function getShopKitPath(slug: string): string {
    return `/shop/kits/${encodeURIComponent(slug)}`
}

// 商店列表的「數位套件」分頁
export const SHOP_DIGITAL_TAB_ROUTE = { path: '/shop', query: { tab: 'digital' } }

export const KIT_NO_REFUND_NOTICE ='數位商品，付款派發後不可退款'
export const KIT_NO_REFUND_CONSENT = '我了解數位商品付款派發後不可退款'
export const KIT_PRICE_MAX = 100000
export const KIT_SALE_NOTE_MAX_LENGTH = 1000
// 一筆數位套件訂單最多買幾份（另受每位買家尚未確認付款的件數上限限制）
export const KIT_ORDER_MAX_QUANTITY = MAX_HELD_ITEM_QUANTITY

export interface KitSaleSettingInput {
    price: number | null
    onSale: boolean
    saleNote: string
    coinPrice: number | null
}

// 後台販售設定：售價 1～KIT_PRICE_MAX 的整數（留空代表沒有售價），上架中一定要有售價；
// 模幣兌換價至少 1 模幣（留空代表不能用模幣兌換，跟上架與否無關）；商品說明是純文字
export function parseKitSaleSetting(raw: unknown): InputResult<KitSaleSettingInput> {
    const source = (raw ?? {}) as Record<string, unknown>
    let price: number | null = null
    if (source.price !== null && source.price !== undefined && source.price !== '') {
        const value = Number(source.price)
        if (!Number.isInteger(value) || value < 1 || value > KIT_PRICE_MAX) return { error: `售價要是 1～${KIT_PRICE_MAX} 的整數` }
        price = value
    }
    if (typeof source.onSale !== 'boolean') return { error: '請選擇是否上架' }
    if (source.onSale && price === null) return { error: '上架前請先設定售價' }
    const coinPrice = readCoinAmount(source.coinPrice, '模幣兌換價', 1)
    if (coinPrice.error !== undefined) return { error: coinPrice.error }
    const note = cleanOrderText(source.saleNote, '商品說明', KIT_SALE_NOTE_MAX_LENGTH, { multiline: true })
    if (note.error !== undefined) return { error: note.error }
    return { data: { price, onSale: source.onSale, saleNote: note.data ?? '', coinPrice: coinPrice.data } }
}

// 商店列出的套件：現金上架中（有售價），或有模幣兌換價
export function isKitListedInShop(setting: { price: number | null, onSale: boolean, coinPrice: number | null }): boolean {
    return (setting.onSale && setting.price !== null) || setting.coinPrice !== null
}

// 商店的數位套件商品：套件摘要＋可動部位、水貼數＋現金售價（沒上架是 null，只能用模幣兌換）、模幣兌換價與說明；soldOut 由呼叫端依限量算好傳入（公開資料不帶剩下幾盒）
export function toShopKit(kit: DigitalKit, setting: { price: number | null, onSale: boolean, coinPrice: number | null, saleNote: string }, soldOut: boolean): ShopKit {
    return {
        ...toKitSummary(kit),
        movableParts: getKitJointParts(kit).map(part => part.joint!.label),
        decalCount: kit.decals.length,
        price: setting.onSale ? setting.price : null,
        coinPrice: setting.coinPrice,
        saleNote: setting.saleNote,
        soldOut,
    }
}

// 用模幣兌換還差多少模幣（夠的話是 0）
export function getKitCoinShortfall(balance: number, coinPrice: number): number {
    return Math.max(0, coinPrice - Math.max(0, balance))
}

export interface KitCheckoutInput {
    kitSlug: string
    quantity: number
    note: string | null
    expectedTotal: number
}

// 數位套件結帳（前端與 server 共用，欄位白名單）：要同意服務條款與不可退款；套件是否存在、上架與金額由 server 檢查
export function parseKitCheckoutInput(body: unknown): InputResult<KitCheckoutInput> {
    const source = (body ?? {}) as Record<string, unknown>
    const kitSlug = typeof source.kitSlug === 'string' ? source.kitSlug.trim() : ''
    if (!/^[a-z0-9-]{1,60}$/.test(kitSlug)) return { error: '找不到這盒套件' }
    const quantity = Number(source.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > KIT_ORDER_MAX_QUANTITY) return { error: `數量必須是 1～${KIT_ORDER_MAX_QUANTITY} 的整數` }
    const note = cleanOrderText(source.note, '備註', ORDER_NOTE_MAX_LENGTH, { multiline: true })
    if (note.error !== undefined) return { error: note.error }
    if (source.agreeTerms !== true) return { error: '請先閱讀並同意服務條款與下單須知' }
    if (source.agreeNoRefund !== true) return { error: `請勾選「${KIT_NO_REFUND_CONSENT}」` }
    const expectedTotal = Number(source.expectedTotal)
    if (!Number.isInteger(expectedTotal) || expectedTotal < 0) return { error: '訂單金額不正確，請重新整理後再試' }
    return { data: { kitSlug, quantity, note: note.data, expectedTotal } }
}

// 推薦商店的數位套件（節慶禮領取頁、工作台完成後、我的禮物）：不推售完與 exclude 的套件（剛領到或正在玩的那盒），
// prefer 的排前面（例如活動裡沒選的其他套件），其餘照商店原本的順序；total 是可推薦的總數（「看全部」連結用）
export function pickShopKitSuggestions<T extends Pick<ShopKit, 'slug' | 'soldOut'>>(
    kits: readonly T[],
    options: { exclude?: readonly string[], prefer?: readonly string[], limit: number },
): { kits: T[], total: number } {
    const exclude = new Set(options.exclude ?? [])
    const prefer = options.prefer ?? []
    const eligible = kits.filter(kit => !kit.soldOut && !exclude.has(kit.slug))
    const rank = (kit: T) => prefer.includes(kit.slug) ? 0 : 1
    const sorted = eligible.map((kit, index) => ({ kit, index })).sort((a, b) => rank(a.kit) - rank(b.kit) || a.index - b.index).map(item => item.kit)
    return { kits: sorted.slice(0, Math.max(0, options.limit)), total: eligible.length }
}
