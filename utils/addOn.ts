import type { AddOnOffer, AddOnOfferItem, AddOnPromotionInput } from "~/types/addOn"
import type { InputResult } from "./modelInput"
import { formatNtd } from "./coupon"

// 加購活動共用邏輯：前端與 server 共用，計價一律以 server 為準；規則見 docs/add-on.md
export const ADD_ON_NAME_MAX_LENGTH = 30
export const ADD_ON_TITLE_MAX_LENGTH = 30
export const ADD_ON_DESCRIPTION_MAX_LENGTH = 200
export const ADD_ON_MAIN_MAX = 200
export const ADD_ON_ITEM_MAX = 50
export const ADD_ON_LIMIT_MAX = 99
export const ADD_ON_AMOUNT_MAX = 100_000
// 計價時「同時是活動商品又是加購品」的件數分配最多列舉幾種，超過就全部當活動商品（購物車最多 20 種，實際不會超過）
const MAX_ROLE_COMBINATIONS = 4096

// 給買家看的加購規則：條款頁「加購優惠」段落與「加購規則」彈窗共用；具體數字以各活動標示為準，不寫進共通規則
export const ADD_ON_RULES: { title: string, text: string }[] = [
    { title: '套用方式', text: '購物車同時有活動商品與加購品時，自動以加購價計算，不需輸入優惠碼；實際金額以結帳頁顯示為準。' },
    { title: '加購條件', text: '各活動的加購品、加購價、可加購件數、活動期間與最低金額，以活動標示為準；超過可加購件數的部分以原價計算。' },
    { title: '恢復原價', text: '移除活動商品、活動商品合計未達最低金額，或活動已結束、暫停時，加購品恢復原價；以加購價購買的商品不計入活動商品。' },
    { title: '多個活動', text: '同一件加購品符合多個活動時，系統自動以對你較划算的方式計算，每件商品只會套用一次加購價。' },
    { title: '優惠券與運費', text: '加購可與優惠券並用，每筆訂單仍限用一張券；優惠券的最低消費、折扣金額與超商運費，都以套用加購價後的商品金額計算。' },
    { title: '庫存', text: '加入購物車不會保留商品，以下單時的庫存為準。' },
    { title: '金額變動', text: '結帳期間活動內容或商品售價有變動時，送出訂單會請你重新確認金額；訂單成立後以下單時的金額為準，不受活動後續調整影響。' },
    { title: '取消與退款', text: '加購品與活動商品屬同一筆訂單，取消或退款都以整筆訂單辦理，不支援只取消其中幾件；活動商品若缺貨無法出貨，賣家會取消整筆訂單並全額退款。' },
    { title: '賣家權利', text: '賣家保留調整、暫停或提前結束加購活動的權利；加購價如因系統或標示錯誤而明顯不合理，賣家得取消訂單並全額退款。' },
]
// 下單須知的一條（標題「加購優惠」由下單須知元件加粗顯示）
export const ADD_ON_ORDER_NOTICE = '購物車同時有活動商品與加購品時自動以加購價計算；取消或退款以整筆訂單辦理。完整規則見服務條款「加購優惠」。'
// 結帳頁：訂單有加購價商品時顯示在金額明細下方
export const ADD_ON_CHECKOUT_NOTICE = '本訂單含加購優惠商品：取消或退款以整筆訂單辦理，不支援只取消其中幾件；活動商品缺貨時整筆取消並全額退款。'

type ActiveSource = { isActive?: boolean, startsAt: string | Date | null, endsAt: string | Date | null }

// 活動是否進行中：啟用、已開始、未結束（endsAt 不含）
export function isAddOnOfferActive(offer: ActiveSource, now = new Date()): boolean {
    if (offer.isActive === false) return false
    if (offer.startsAt && new Date(offer.startsAt).getTime() > now.getTime()) return false
    if (offer.endsAt && new Date(offer.endsAt).getTime() <= now.getTime()) return false
    return true
}

// 站長後台列表顯示的狀態
export function getAdminAddOnStatus(offer: ActiveSource, now = new Date()): { label: string, active: boolean } {
    if (offer.isActive === false) return { label: '已停用', active: false }
    if (offer.endsAt && new Date(offer.endsAt).getTime() <= now.getTime()) return { label: '已結束', active: false }
    if (offer.startsAt && new Date(offer.startsAt).getTime() > now.getTime()) return { label: '尚未開始', active: false }
    return { label: '進行中', active: true }
}

// 一列商品實收金額：單價 × 數量 − 加購少收的金額（購物車、結帳、訂單明細、優惠券計算共用）
export function getAddOnLineAmount(line: { unitPrice: number, quantity: number, addOnDiscount?: number }): number {
    return line.unitPrice * line.quantity - (line.addOnDiscount ?? 0)
}

// 訂單共省了多少加購優惠（訂單頁、站長訂單管理的金額明細用）
export function getOrderAddOnSaving(items: { addOnDiscount?: number }[]): number {
    return items.reduce((sum, item) => sum + (item.addOnDiscount ?? 0), 0)
}

export type AddOnCartLine ={ listingId: number, price: number, quantity: number }
export type AddOnLinePart = { promotionId: number, title: string, price: number, quantity: number }
export type AddOnLinePricing = {
    listingId: number
    quantity: number //購物車裡的件數
    addOnQuantity: number //以加購價計算的件數
    addOnDiscount: number //比原價少收的金額（整列合計）
    parts: AddOnLinePart[] //各活動的加購價與件數（多個活動時由便宜到貴）
}
// 購物車裡有活動商品的活動：是否已解鎖（有活動商品且達最低金額）、還差多少
export type AddOnOfferStatus = { id: number, mainCount: number, mainAmount: number, unlocked: boolean, shortfall: number }
export type AddOnPricing = {
    lines: AddOnLinePricing[] //順序與傳入的購物車明細相同
    totalDiscount: number
    offers: AddOnOfferStatus[]
}

type ActiveEntry = { offer: AddOnOffer, mains: number[], items: AddOnOfferItem[] }

// 加購計價：購物車同時有活動商品與加購品時，加購品以加購價計算
// - 每件活動商品可讓每個加購品各用加購價買 limitPerMain 件，超過的照原價；活動商品原價小計要達 minMainAmount
// - 同一個加購品在多個活動時，各活動的件數上限合計，由便宜的加購價先用
// - 以加購價買的件數不算活動商品；同一個活動裡活動商品不能同時是加購品（略過），加購價不低於售價的也略過
// - 商品同時是 A 活動的活動商品與 B 活動的加購品時，列舉這些商品有幾件當加購品，取買家省最多的分配（同樣省時保留較多活動商品）
export function calculateAddOnPricing(lines: AddOnCartLine[], offers: AddOnOffer[], now = new Date()): AddOnPricing {
    const byId = new Map(lines.map(line => [line.listingId, line]))
    const active: ActiveEntry[] = offers
        .filter(offer => isAddOnOfferActive(offer, now))
        .map(offer => ({
            offer,
            mains: offer.mainListingIds.filter(id => byId.has(id)),
            items: offer.items.filter((item) => {
                const line = byId.get(item.listingId)
                return !!line && !offer.mainListingIds.includes(item.listingId) && item.limitPerMain >= 1 && item.price >= 1 && item.price < line.price
            }),
        }))
        .filter(entry => entry.mains.length)
    const withItems = active.filter(entry => entry.items.length)
    const itemIds = new Set(withItems.flatMap(entry => entry.items.map(item => item.listingId)))
    //所有進行中活動的活動商品（包括購物車還沒有加購品的活動），讓同時是加購品的商品也會試算當活動商品的分配
    const mainIds = new Set(active.flatMap(entry => entry.mains))
    const dual = lines.filter(line => itemIds.has(line.listingId) && mainIds.has(line.listingId))

    const asB = new Map<number, number>()
    for (const line of lines) {
        if (itemIds.has(line.listingId) && !mainIds.has(line.listingId)) asB.set(line.listingId, line.quantity)
    }
    for (const line of dual) asB.set(line.listingId, 0)

    let best = evaluateAddOnAssignment(lines, active, asB)
    let bestAsB = 0
    const combinations = dual.reduce((count, line) => count * (line.quantity + 1), 1)
    if (dual.length && combinations <= MAX_ROLE_COMBINATIONS) {
        const counters = dual.map(() => 0)
        for (let step = 1; step < combinations; step++) {
            //像里程表一樣進位，依序列舉每種件數分配
            for (let index = 0; index < counters.length; index++) {
                if (counters[index] < dual[index].quantity) {
                    counters[index]++
                    break
                }
                counters[index] = 0
            }
            dual.forEach((line, index) => asB.set(line.listingId, counters[index]))
            const result = evaluateAddOnAssignment(lines, active, asB)
            const asBTotal = counters.reduce((sum, count) => sum + count, 0)
            if (result.totalDiscount > best.totalDiscount || (result.totalDiscount === best.totalDiscount && asBTotal < bestAsB)) {
                best = result
                bestAsB = asBTotal
            }
        }
    }
    return best
}

function evaluateAddOnAssignment(lines: AddOnCartLine[], active: ActiveEntry[], asB: Map<number, number>): AddOnPricing {
    const byId = new Map(lines.map(line => [line.listingId, line]))
    const mainUnits = (id: number) => (byId.get(id)?.quantity ?? 0) - (asB.get(id) ?? 0)
    const offers = active.map(({ offer, mains }) => {
        const mainCount = mains.reduce((sum, id) => sum + mainUnits(id), 0)
        const mainAmount = mains.reduce((sum, id) => sum + mainUnits(id) * byId.get(id)!.price, 0)
        const unlocked = mainCount > 0 && mainAmount >= offer.minMainAmount
        return { id: offer.id, mainCount, mainAmount, unlocked, shortfall: unlocked ? 0 : Math.max(offer.minMainAmount - mainAmount, 0) }
    })
    let totalDiscount = 0
    const result = lines.map((line): AddOnLinePricing => {
        let remaining = asB.get(line.listingId) ?? 0
        const parts: AddOnLinePart[] = []
        if (remaining > 0) {
            const slots = active.flatMap(({ offer, items }, index) => {
                const item = items.find(entry => entry.listingId === line.listingId)
                const status = offers[index]
                return item && status.unlocked ? [{ promotionId: offer.id, title: offer.title, price: item.price, cap: item.limitPerMain * status.mainCount }] : []
            }).sort((a, b) => a.price - b.price || a.promotionId - b.promotionId)
            for (const slot of slots) {
                if (remaining <= 0) break
                const quantity = Math.min(remaining, slot.cap)
                if (quantity <= 0) continue
                parts.push({ promotionId: slot.promotionId, title: slot.title, price: slot.price, quantity })
                remaining -= quantity
            }
        }
        const addOnQuantity = parts.reduce((sum, part) => sum + part.quantity, 0)
        const addOnDiscount = parts.reduce((sum, part) => sum + (line.price - part.price) * part.quantity, 0)
        totalDiscount += addOnDiscount
        return { listingId: line.listingId, quantity: line.quantity, addOnQuantity, addOnDiscount, parts }
    })
    return { lines: result, totalDiscount, offers }
}

// 明細（單價 unitPrice）帶上加購少收的金額 addOnDiscount：結帳試算優惠券、前台結帳頁共用
export function withAddOnDiscounts<T extends { listingId: number, unitPrice: number, quantity: number }>(lines: T[], offers: AddOnOffer[], now = new Date()): (T & { addOnDiscount: number })[] {
    const pricing = calculateAddOnPricing(lines.map(line => ({ listingId: line.listingId, price: line.unitPrice, quantity: line.quantity })), offers, now)
    return lines.map((line, index) => ({ ...line, addOnDiscount: pricing.lines[index].addOnDiscount }))
}

// 這個商品是活動商品的進行中活動（商品頁加購區、加入購物車後的加購彈窗用）
export function getAddOnOffersForMain(offers: AddOnOffer[], listingId: number, now = new Date()): AddOnOffer[] {
    return offers.filter(offer => offer.mainListingIds.includes(listingId) && isAddOnOfferActive(offer, now))
}

// 活動結束日（台灣時間）的月/日；endsAt 存的是結束日隔天 00:00
export function formatAddOnEndDate(endsAt: string | Date): string {
    const taipei = new Date(new Date(endsAt).getTime() - 1 + 8 * 60 * 60 * 1000)
    return `${taipei.getUTCMonth() + 1}/${taipei.getUTCDate()}`
}

// 給買家看的活動條件（商品頁加購區、加購彈窗共用），一句一項；沒設定的條件不列
export function describeAddOnOffer(offer: Pick<AddOnOffer, 'items' | 'minMainAmount' | 'endsAt'>): string[] {
    const limits = [...new Set(offer.items.map(item => item.limitPerMain))]
    return [
        limits.length === 1
            ? `購買任一件活動商品，可用加購價帶走加購品，每件活動商品各限加購 ${limits[0]} 件`
            : '購買任一件活動商品，可用加購價帶走加購品，可加購件數依各加購品標示',
        ...(offer.minMainAmount > 0 ? [`活動商品合計滿 ${formatNtd(offer.minMainAmount)} 才能加購`] : []),
        ...(offer.endsAt ? [`活動到 ${formatAddOnEndDate(offer.endsAt)}`] : []),
    ]
}

// 購物車變動後失去加購價的商品（例如移除了活動商品），一則一行；titleOf 取商品名稱
// 買家自己減少加購品件數造成的減少不算（只比較還在購物車裡的件數）
export function getAddOnLostNotices(before: AddOnPricing, after: AddOnPricing, titleOf: (listingId: number) => string): string[] {
    return after.lines.flatMap((line) => {
        const previous = before.lines.find(entry => entry.listingId === line.listingId)
        const lost = Math.min(previous?.addOnQuantity ?? 0, line.quantity) - line.addOnQuantity
        return lost > 0 ? [`「${titleOf(line.listingId)}」已不符合加購條件，${lost} 件恢復原價`] : []
    })
}

// 文字欄位：去頭尾空白；含控制字元或超過長度回傳錯誤
function readText(value: unknown, label: string, maxLength: number, required: boolean): InputResult<string> {
    if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
    const text = (value ?? '').trim()
    if (!text) return required ? { error: `請填寫${label}` } : { data: '' }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0009\u000B-\u001F\u007F]/.test(text)) return { error: `${label}含有不允許的字元` }
    if (Array.from(text).length > maxLength) return { error: `${label}最多 ${maxLength} 字` }
    return { data: text }
}

function readInt(value: unknown, label: string, min: number, max: number, fallback?: number): InputResult<number> {
    if ((value === null || value === undefined || value === '') && fallback !== undefined) return { data: fallback }
    const number = Number(value)
    if (value === null || value === '' || !Number.isInteger(number) || number < min || number > max) return { error: `${label}必須是 ${min}～${max} 的整數` }
    return { data: number }
}

function readDate(value: unknown, label: string): InputResult<string | null> {
    if (value === null || value === undefined || value === '') return { data: null }
    const date = new Date(typeof value === 'string' ? value : NaN)
    if (Number.isNaN(date.getTime())) return { error: `${label}格式不正確` }
    return { data: date.toISOString() }
}

// 站長新增/編輯加購活動的欄位白名單檢查（前端與 server 共用）；商品是否存在、加購價是否低於售價由 server 另外檢查
export function parseAddOnPromotionInput(body: unknown): InputResult<AddOnPromotionInput> {
    const source = (body ?? {}) as Record<string, unknown>
    const name = readText(source.name, '名稱', ADD_ON_NAME_MAX_LENGTH, true)
    if (name.error !== undefined) return name
    const title = readText(source.title, '買家看到的名稱', ADD_ON_TITLE_MAX_LENGTH, true)
    if (title.error !== undefined) return title
    const description = readText(source.description, '說明', ADD_ON_DESCRIPTION_MAX_LENGTH, false)
    if (description.error !== undefined) return description
    const minMainAmount = readInt(source.minMainAmount, '活動商品最低金額', 0, ADD_ON_AMOUNT_MAX, 0)
    if (minMainAmount.error !== undefined) return minMainAmount
    const startsAt = readDate(source.startsAt, '開始時間')
    if (startsAt.error !== undefined) return startsAt
    const endsAt = readDate(source.endsAt, '結束時間')
    if (endsAt.error !== undefined) return endsAt
    if (startsAt.data && endsAt.data && new Date(endsAt.data) <= new Date(startsAt.data)) return { error: '結束日不能早於開始日' }

    const rawMains = source.mainListingIds
    if (!Array.isArray(rawMains) || !rawMains.length) return { error: '請選擇至少一個活動商品' }
    if (rawMains.length > ADD_ON_MAIN_MAX) return { error: `活動商品最多 ${ADD_ON_MAIN_MAX} 個` }
    const mainListingIds: number[] = []
    for (const raw of rawMains) {
        const id = Number(raw)
        if (!Number.isInteger(id) || id <= 0) return { error: '活動商品格式不正確' }
        if (!mainListingIds.includes(id)) mainListingIds.push(id)
    }

    const rawItems = source.items
    if (!Array.isArray(rawItems) || !rawItems.length) return { error: '請新增至少一個加購品' }
    if (rawItems.length > ADD_ON_ITEM_MAX) return { error: `加購品最多 ${ADD_ON_ITEM_MAX} 個` }
    const items: AddOnOfferItem[] = []
    for (const raw of rawItems) {
        const entry = (raw ?? {}) as Record<string, unknown>
        const listingId = Number(entry.listingId)
        if (!Number.isInteger(listingId) || listingId <= 0) return { error: '請選擇加購品' }
        if (items.some(item => item.listingId === listingId)) return { error: `加購品 #${listingId} 重複了` }
        if (mainListingIds.includes(listingId)) return { error: `商品 #${listingId} 不能同時是活動商品與加購品` }
        const price = readInt(entry.price, `加購品 #${listingId} 的加購價`, 1, ADD_ON_AMOUNT_MAX)
        if (price.error !== undefined) return price
        const limitPerMain = readInt(entry.limitPerMain, `加購品 #${listingId} 的可加購件數`, 1, ADD_ON_LIMIT_MAX)
        if (limitPerMain.error !== undefined) return limitPerMain
        items.push({ listingId, price: price.data, limitPerMain: limitPerMain.data })
    }

    return {
        data: {
            name: name.data,
            title: title.data,
            description: description.data,
            isActive: source.isActive !== false,
            startsAt: startsAt.data,
            endsAt: endsAt.data,
            minMainAmount: minMainAmount.data,
            mainListingIds,
            items,
        },
    }
}

// 稀缺提示只用真實資料：商品剩餘件數不超過這個數字時顯示「僅剩 N 件」，活動剩不到這麼多天時顯示倒數
export const ADD_ON_LOW_STOCK = 3
export const ADD_ON_ENDING_DAYS = 7

// 商品剩餘件數的稀缺提示；不夠少時回傳 null
export function getAddOnStockHint(available: number): string | null {
    return available > 0 && available <= ADD_ON_LOW_STOCK ? `僅剩 ${available} 件` : null
}

// 活動快結束的倒數提示（以剩餘時間無條件進位算天數）；沒有結束日或還很久時回傳 null
export function getAddOnEndingHint(endsAt: string | Date | null, now = new Date()): string | null {
    if (!endsAt) return null
    const left = new Date(endsAt).getTime() - now.getTime()
    if (left <= 0) return null
    const days = Math.ceil(left / (24 * 60 * 60 * 1000))
    if (days > ADD_ON_ENDING_DAYS) return null
    return days <= 1 ? '今天最後一天' : `活動剩 ${days} 天`
}

// 這個商品是加購品的進行中活動與加購價（加購品商品頁提示、商品卡片標籤用）
export function getAddOnOffersForItem(offers: AddOnOffer[], listingId: number, now = new Date()): { offer: AddOnOffer, item: AddOnOfferItem }[] {
    return offers.flatMap((offer) => {
        if (!isAddOnOfferActive(offer, now) || offer.mainListingIds.includes(listingId)) return []
        const item = offer.items.find(entry => entry.listingId === listingId)
        return item ? [{ offer, item }] : []
    })
}

// 商品卡片的加購標籤：是活動商品（買了可加購）、是加購品時最低的加購價；price 為商品目前售價，加購價不低於售價的不算
export function getListingAddOnBadge(offers: AddOnOffer[], listing: { id: number, price: number }, now = new Date()): { isMain: boolean, minAddOnPrice: number | null } {
    const isMain = getAddOnOffersForMain(offers, listing.id, now).some(offer => offer.items.some(item => item.listingId !== listing.id))
    const prices = getAddOnOffersForItem(offers, listing.id, now).map(({ item }) => item.price).filter(price => price < listing.price)
    return { isMain, minAddOnPrice: prices.length ? Math.min(...prices) : null }
}

export type CartAddOnSuggestion = {
    offerId: number
    unlocked: boolean
    mainAmount: number //活動商品原價小計（不含以加購價購買的件數）
    shortfall: number //還差多少解鎖，已解鎖為 0
    items: { item: AddOnOfferItem, remaining: number }[] //remaining：已解鎖時還能用加購價再加幾件；未解鎖時為解鎖後可加購的件數
}

// 購物車／結帳頁的加購推薦與解鎖進度：購物車裡有活動商品的活動，列出還能用加購價再加的加購品
// 已解鎖：每個加購品的件數上限（limitPerMain × 活動商品件數）扣掉這個活動已套用的件數，用完的不列；未解鎖：列出解鎖後可加購的件數並帶還差多少
export function getCartAddOnSuggestions(pricing: AddOnPricing, offers: AddOnOffer[], now = new Date()): CartAddOnSuggestion[] {
    const used = new Map<string, number>()
    for (const line of pricing.lines) {
        for (const part of line.parts) used.set(`${part.promotionId}:${line.listingId}`, (used.get(`${part.promotionId}:${line.listingId}`) ?? 0) + part.quantity)
    }
    return pricing.offers.flatMap((status) => {
        const offer = offers.find(entry => entry.id === status.id)
        if (!offer || !isAddOnOfferActive(offer, now) || status.mainCount <= 0) return []
        const items = offer.items
            .filter(item => !offer.mainListingIds.includes(item.listingId))
            .map(item => ({ item, remaining: item.limitPerMain * status.mainCount - (used.get(`${offer.id}:${item.listingId}`) ?? 0) }))
            .filter(entry => entry.remaining > 0)
        return items.length ? [{ offerId: offer.id, unlocked: status.unlocked, mainAmount: status.mainAmount, shortfall: status.shortfall, items }] : []
    })
}
