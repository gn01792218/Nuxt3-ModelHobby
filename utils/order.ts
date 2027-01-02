import { MYSHIP_HOST, SHOP_RULES, ShippingMethod, type ShippingFeeTable } from "~/data/shop"
import { OrderAction, OrderStatus, PaymentMethod, type CartItem, type CheckoutRequest, type CheckoutStatus, type Order, type OrderActor, type UserHoldStatus } from "~/types/order"
import type { CheckoutCoupon } from "~/types/coupon"
import type { InputResult } from "./modelInput"
import { getShippingFee } from "./shippingFee"
import { COUPON_MIN_PAYABLE } from "./coupon"
import { POKE_BUY_MAX_PER_ORDER_MAX, calculateCreditUse } from "./storeCredit"

// 訂單（購物車結帳）共用邏輯：前端與 server 共用，計算與檢查都以 server 為準

// 站長訂單管理裡找到某筆訂單的網址（全部分頁＋用訂單編號搜尋）；通知信要完整網址時在前面接上網站網址
export function getAdminOrderPath(orderNo: string): string {
    return `/User/MyModel/Orders?tab=${encodeURIComponent('全部')}&q=${encodeURIComponent(orderNo)}`
}

// 一筆訂單最多幾種商品、單一商品最多幾件；購物車同樣限制
export const MAX_ORDER_ITEMS = 20
export const MAX_ITEM_QUANTITY = 99
// 還沒確認付款、仍佔住商品的訂單狀態：回報匯款只是買家自述，站長確認入帳前都算，避免假回報匯款繞過上限
export const HOLDING_ORDER_STATUSES = [OrderStatus.待付款, OrderStatus.待確認入帳]
// 站長已確認入帳的訂單狀態（瀏覽統計的「成交」）；取消、退款與尚未確認付款的不算
export const PAID_ORDER_STATUSES = [OrderStatus.待出貨, OrderStatus.已出貨, OrderStatus.已到店, OrderStatus.待面交, OrderStatus.已完成]
// 已付款、等站長出貨或面交的訂單狀態（休假設定提醒休假前要處理的訂單）
export const AWAITING_DELIVERY_ORDER_STATUSES = [OrderStatus.待出貨, OrderStatus.待面交]
// 每位買家同時最多幾筆、合計幾件尚未確認付款的訂單，避免惡意下單鎖住庫存；其中賣貨便待付款訂單另外限制筆數（提供賣場連結後不會逾期自動取消）
export const MAX_PENDING_ORDERS = 3
export const MAX_HELD_ITEM_QUANTITY = 5
export const MAX_PENDING_MYSHIP_ORDERS = 1
// 被限制時一併說明原因，買家才知道為什麼不能下單、怎麼解除
const HOLD_LIMIT_REASON = '為避免商品被下單後未付款而佔住、讓其他買家買不到'
// 尚未確認付款的訂單筆數到上限時的說明（結帳頁與下單 API 共用）；賣貨便訂單提供賣場連結後買家不能自己取消，要聯絡賣家
export function getPendingLimitMessage(): string {
  return `${HOLD_LIMIT_REASON}，每位買家同時最多 ${MAX_PENDING_ORDERS} 筆尚未確認付款的訂單（待付款或待確認入帳）。請先完成付款、取消其他待付款訂單，或等賣家確認入帳後再下單（已提供賣場連結的賣貨便訂單請聯絡賣家取消）`
}
// 尚未確認付款的訂單合計件數加上這筆會超過上限時的說明；不超過回 null
export function getHeldQuantityLimitMessage(heldQuantity: number, newQuantity: number): string | null {
  if (heldQuantity + newQuantity <= MAX_HELD_ITEM_QUANTITY) return null
  const remaining = Math.max(0, MAX_HELD_ITEM_QUANTITY - heldQuantity)
  const current = heldQuantity > 0 ? `您尚未確認付款的訂單已有 ${heldQuantity} 件，` : ''
  const action = remaining > 0 ? `這筆最多還能買 ${remaining} 件，請回購物車減少數量` : '請先完成付款、取消其他待付款訂單，或等賣家確認入帳後再下單'
  return `${HOLD_LIMIT_REASON}，每位買家尚未確認付款（待付款或待確認入帳）的商品合計最多 ${MAX_HELD_ITEM_QUANTITY} 件。${current}${action}`
}
export function getMyshipPendingLimitMessage(): string {
  return `賣貨便訂單提供賣場連結後不會逾期自動取消，${HOLD_LIMIT_REASON}，同時最多 ${MAX_PENDING_MYSHIP_ORDERS} 筆待付款的賣貨便訂單。請先完成該筆付款，或改選其他取貨方式`
}
// 待付款狀況的三個計數查詢結果（訂單筆數、賣貨便待付款筆數、商品件數合計）整理成 UserHoldStatus；沒有訂單時件數合計是 null，當作 0
export function toUserHoldStatus(pendingOrders: number, pendingMyshipOrders: number, heldQuantitySum: number | null | undefined): UserHoldStatus {
  return { pendingOrders, pendingMyshipOrders, heldQuantity: heldQuantitySum ?? 0 }
}
// 結帳頁狀態：收款帳號只帶「是否已設定」的布林值，加上各項上限給前端提早提示
export function buildCheckoutStatus(paymentReady: boolean, hold: UserHoldStatus): CheckoutStatus {
  return {
    paymentReady,
    ...hold,
    maxPendingOrders: MAX_PENDING_ORDERS,
    maxHeldQuantity: MAX_HELD_ITEM_QUANTITY,
    maxPendingMyshipOrders: MAX_PENDING_MYSHIP_ORDERS,
  }
}
export const RECEIVER_NAME_MAX_LENGTH = 30
export const CVS_STORE_NAME_MAX_LENGTH = 30
export const MEETUP_NOTE_MAX_LENGTH = 100
export const MEETUP_PLACE_MAX_LENGTH = 100 //站長填的約定面交地點

// 用地點文字搜尋的 Google 地圖連結（面交地點附在信件與訂單頁，買家點了可導航）；網址固定開頭，文字經編碼，不會變成其他網址
export function getMapSearchUrl(place: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.trim())}`
}
export const ORDER_NOTE_MAX_LENGTH = 300
export const ORDER_TEXT_MAX_LENGTH = 200 //站長填的追加運費原因、取消原因、備註
export const EXTRA_SHIPPING_FEE_MAX = 1000

export const ORDER_STATUS_OPTIONS = (Object.keys(OrderStatus) as (keyof typeof OrderStatus)[])
  .filter(key => Number.isNaN(Number(key)))
  .map(label => ({ label, value: OrderStatus[label] }))

export function getOrderStatusLabel(status: OrderStatus): string {
  return OrderStatus[status] ?? '未知'
}

// 訂單狀態標籤（UBadge）顏色：等買家動作琥珀、等站長動作藍、進行中綠、結束灰、取消/退款紅
export function getOrderStatusBadgeColor(status: OrderStatus): 'ochre' | 'blue' | 'green' | 'gray' | 'red' {
  if (status === OrderStatus.待付款 || status === OrderStatus.已到店) return 'ochre'
  if (status === OrderStatus.待確認入帳 || status === OrderStatus.待出貨 || status === OrderStatus.待面交) return 'blue'
  if (status === OrderStatus.已出貨) return 'green'
  if (status === OrderStatus.已完成) return 'gray'
  return 'red'
}

// 訂單是否還在進行中（未完成、未取消、未退款）
export function isOrderOpen(status: OrderStatus): boolean {
  return ![OrderStatus.已完成, OrderStatus.已取消, OrderStatus.已退款].includes(status)
}

// 各動作的執行者與允許的目前狀態；to 回傳執行後的狀態（不寫代表不變）
type ActionOrder = Pick<Order, 'status' | 'shippingMethod' | 'extraFeePaid' | 'extraShippingFee'> & Partial<Pick<Order, 'myshipUrl'>>
type ActionRule = {
  actor: OrderActor
  from: OrderStatus[]
  to?: (order: ActionOrder) => OrderStatus
  check?: (order: ActionOrder) => string | null
}
export const ORDER_ACTION_RULES: Record<OrderAction, ActionRule> = {
  [OrderAction.回報匯款]: {
    actor: 'buyer',
    from: [OrderStatus.待付款],
    to: () => OrderStatus.待確認入帳,
    check: order => isMyshipShipping(order.shippingMethod) ? '賣貨便訂單不用回報匯款，賣家確認付款後會通知您' : null,
  },
  //賣貨便訂單提供賣場連結後，買家可能已在賣貨便付款（本站看不到），改由站長核對後取消
  [OrderAction.買家取消]: {
    actor: 'buyer',
    from: [OrderStatus.待付款],
    to: () => OrderStatus.已取消,
    check: order => isMyshipShipping(order.shippingMethod) && order.myshipUrl ? '已提供賣貨便賣場，如需取消請聯絡賣家' : null,
  },
  [OrderAction.確認收貨]: { actor: 'buyer', from: [OrderStatus.已出貨, OrderStatus.已到店], to: () => OrderStatus.已完成 },
  [OrderAction.回報補匯]: {
    actor: 'buyer',
    from: [OrderStatus.待確認入帳, OrderStatus.待出貨],
    check: order => order.extraFeePaid ? '這筆訂單沒有待補的運費' : null,
  },
  //匯款：買家回報後確認；賣貨便：買家不回報，站長貼上賣場連結後在賣貨便看到付款就直接確認
  [OrderAction.確認入帳]: {
    actor: 'owner',
    from: [OrderStatus.待付款, OrderStatus.待確認入帳],
    //數位套件訂單確認入帳時就派發到買家帳號，訂單直接完成
    to: (order) => {
      if (isDigitalOrder(order)) return OrderStatus.已完成
      return order.shippingMethod === ShippingMethod.面交 ? OrderStatus.待面交 : OrderStatus.待出貨
    },
    check: (order) => {
      if (order.status !== OrderStatus.待付款) return null
      if (!isMyshipShipping(order.shippingMethod)) return '買家尚未回報匯款'
      return order.myshipUrl ? null : '請先提供賣貨便賣場連結'
    },
  },
  [OrderAction.出貨]: {
    actor: 'owner',
    from: [OrderStatus.待出貨],
    to: () => OrderStatus.已出貨,
    check: order => order.extraFeePaid ? null : '追加運費尚未補匯，不能出貨',
  },
  [OrderAction.面交完成]: { actor: 'owner', from: [OrderStatus.待面交], to: () => OrderStatus.已完成 },
  //交貨便／店到店本站收不到貨態，站長看到到店通知（或查詢貨態）後手動標記並寄信提醒買家取貨；賣貨便由賣貨便自己通知
  [OrderAction.標記到店]: {
    actor: 'owner',
    from: [OrderStatus.已出貨],
    to: () => OrderStatus.已到店,
    check: order => isCvsShipping(order.shippingMethod) ? null : '只有交貨便、店到店訂單需要標記已到店',
  },
  [OrderAction.標記完成]: { actor: 'owner', from: [OrderStatus.已出貨, OrderStatus.已到店], to: () => OrderStatus.已完成 },
  [OrderAction.站長取消]: { actor: 'owner', from: [OrderStatus.待付款, OrderStatus.待確認入帳], to: () => OrderStatus.已取消 },
  [OrderAction.退款]: { actor: 'owner', from: [OrderStatus.待出貨, OrderStatus.待面交, OrderStatus.已出貨, OrderStatus.已到店], to: () => OrderStatus.已退款 },
  [OrderAction.追加運費]: {
    actor: 'owner',
    from: [OrderStatus.待付款, OrderStatus.待確認入帳, OrderStatus.待出貨],
    check: (order) => {
      if (isDigitalOrder(order)) return '數位套件訂單沒有運費'
      if (order.shippingMethod === ShippingMethod.面交) return '面交訂單不需要追加運費'
      if (isMyshipShipping(order.shippingMethod)) return '賣貨便訂單不能追加運費'
      if (order.extraShippingFee > 0) return '這筆訂單已經追加過運費'
      return null
    },
  },
  [OrderAction.確認補匯]: {
    actor: 'owner',
    from: [OrderStatus.待確認入帳, OrderStatus.待出貨],
    check: order => order.extraFeePaid ? '這筆訂單沒有待補的運費' : null,
  },
  [OrderAction.約定面交]: {
    actor: 'owner',
    from: [OrderStatus.待確認入帳, OrderStatus.待面交],
    check: order => order.shippingMethod === ShippingMethod.面交 ? null : '只有面交訂單能約定面交時間',
  },
  //賣場連結可重新提供（例如貼錯），每次提供都重新計算付款期限
  [OrderAction.提供賣場連結]: {
    actor: 'owner',
    from: [OrderStatus.待付款],
    check: order => isMyshipShipping(order.shippingMethod) ? null : '只有賣貨便訂單需要提供賣場連結',
  },
  [OrderAction.站長備註]: { actor: 'owner', from: Object.values(OrderStatus).filter((value): value is OrderStatus => typeof value === 'number') },
}

export function isOrderAction(value: unknown): value is OrderAction {
  return Object.values(OrderAction).includes(value as OrderAction)
}

// 動作能不能執行：回傳執行後的狀態，或不能執行的原因
export function resolveOrderAction(order: ActionOrder, action: OrderAction, actor: OrderActor): InputResult<OrderStatus> {
  const rule = ORDER_ACTION_RULES[action]
  if (!rule || rule.actor !== actor) return { error: '沒有權限執行這個動作' }
  if (!rule.from.includes(order.status)) return { error: `訂單目前是「${getOrderStatusLabel(order.status)}」，不能執行這個動作` }
  const error = rule.check?.(order)
  if (error) return { error }
  return { data: rule.to ? rule.to(order) : order.status }
}

// 目前可執行的動作（畫面決定要顯示哪些按鈕）
export function getAvailableOrderActions(order: ActionOrder, actor: OrderActor): OrderAction[] {
  return (Object.values(OrderAction) as OrderAction[]).filter(action => resolveOrderAction(order, action, actor).data !== undefined)
}

// 確認入帳時要把購買紀錄改成已賣出；取消時要釋放保留數量；退款時要還原已賣出的購買紀錄
export function isSaleAction(action: OrderAction): boolean {
  return action === OrderAction.確認入帳
}
export function releasesReservation(action: OrderAction): boolean {
  return action === OrderAction.買家取消 || action === OrderAction.站長取消
}

// 訂單金額：商品總額＋運費（面交免運、超商依商品總額級距整筆收一次）−優惠折抵（由 utils/coupon.ts 的 calculateCouponDiscount 算出）−購物金折抵＋洞洞樂金錢加購
// 商品總額已扣掉加購少收的金額（addOnDiscount，見 utils/addOn.ts）；運費級距依加購後、優惠折抵前的商品總額計算（超商依申報價值收費）
// extras.credit 是可用的購物金餘額（只折扣掉優惠後的商品金額，見 utils/storeCredit.ts 的 calculateCreditUse），extras.pokeBuyAmount 是加購金額（不能用購物金付）
export function calculateOrderAmounts(lines: { unitPrice: number, quantity: number, addOnDiscount?: number }[], shippingMethod: ShippingMethod, feeTable: ShippingFeeTable, discount = 0, extras: { credit?: number, pokeBuyAmount?: number } = {}) {
  const itemsTotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity - (line.addOnDiscount ?? 0), 0)
  const shippingFee = getShippingFee(shippingMethod, itemsTotal, feeTable)
  //折抵後至少留 COUPON_MIN_PAYABLE 元（0 元訂單無法走匯款流程）
  const applied = Math.max(Math.min(discount, itemsTotal + shippingFee - COUPON_MIN_PAYABLE), 0)
  const pokeBuyAmount = Math.max(0, extras.pokeBuyAmount ?? 0)
  const creditUsed = calculateCreditUse({
    balance: extras.credit ?? 0,
    goodsPayable: itemsTotal - applied,
    totalBeforeCredit: itemsTotal + shippingFee - applied + pokeBuyAmount,
    minPayable: COUPON_MIN_PAYABLE,
  })
  return { itemsTotal, shippingFee, discount: applied, creditUsed, pokeBuyAmount, total: itemsTotal + shippingFee - applied - creditUsed + pokeBuyAmount }
}

// 這筆訂單能選的取貨方式：只從站長啟用的方式（getEnabledShippingMethods）裡挑；購物車裡有僅限面交的商品時只能選面交，面交被關閉時回傳空陣列（無法結帳）
export function getAllowedShippingMethods(lines: { meetupOnly: boolean }[], enabledMethods: ShippingMethod[]): ShippingMethod[] {
  if (lines.some(line => line.meetupOnly)) return enabledMethods.filter(method => method === ShippingMethod.面交)
  return enabledMethods
}

export const MEETUP_PAUSED_MESSAGE = '面交目前暫停，購物車裡僅限面交的商品暫時無法購買，請先移除後再結帳'
// 下單時檢查選的取貨方式，不能選時回傳給買家看的原因
export function getShippingMethodError(lines: { meetupOnly: boolean }[], method: ShippingMethod, enabledMethods: ShippingMethod[]): string | null {
  if (getAllowedShippingMethods(lines, enabledMethods).includes(method)) return null
  if (lines.some(line => line.meetupOnly)) return enabledMethods.includes(ShippingMethod.面交) ? '購物車裡有僅限面交的商品，只能選擇面交' : MEETUP_PAUSED_MESSAGE
  return `${getShippingMethodLabel(method)}目前暫停服務，請回結帳頁改選其他取貨方式`
}

// 數位套件訂單：沒有收件人、取貨方式與運費，取貨方式欄位存這個值（不在 ShippingMethod 裡，結帳頁與運費設定不會出現）
export const DIGITAL_SHIPPING_METHOD = 'digital'
export function isDigitalOrder(order: { shippingMethod: ShippingMethod | string }): boolean {
  return order.shippingMethod === DIGITAL_SHIPPING_METHOD
}

// 交貨便／店到店：買家在結帳填門市店號與名稱
export function isCvsShipping(method: ShippingMethod | string): boolean {
  return method === ShippingMethod.SEVEN_ELEVEN || method === ShippingMethod.全家
}
// 7-11 賣貨便：門市在賣貨便下單時選，付款也在賣貨便（只接受線上付款）
export function isMyshipShipping(method: ShippingMethod | string): boolean {
  return method === ShippingMethod.賣貨便
}
// 寄到超商取貨（交貨便、店到店、賣貨便）：超商理賠上限、取貨期限等提醒都適用
export function isStorePickupShipping(method: ShippingMethod | string): boolean {
  return method !== ShippingMethod.面交 && method !== DIGITAL_SHIPPING_METHOD
}
// 取貨方式的顯示名稱（結帳選項、訂單頁、通知信共用）
export function getShippingMethodLabel(method: ShippingMethod | string): string {
  switch (method) {
    case ShippingMethod.面交: return `面交（${SHOP_RULES.meetupCity}）`
    case ShippingMethod.SEVEN_ELEVEN: return '7-11 交貨便'
    case ShippingMethod.全家: return '全家店到店'
    case ShippingMethod.賣貨便: return '7-11 賣貨便'
    case DIGITAL_SHIPPING_METHOD: return '數位套件（派發到您的帳號）'
    default: return String(method)
  }
}

// 付款方式由取貨方式決定：賣貨便在賣貨便付款，其餘匯款
export function getPaymentMethod(method: ShippingMethod): PaymentMethod {
  return isMyshipShipping(method) ? PaymentMethod.賣貨便 : PaymentMethod.匯款
}

// 站長貼的賣貨便賣場連結：只接受 https://myship.7-11.com.tw/ 底下的網址（不可帶帳密、不可換埠），避免把其他網站的連結寄給買家
export const MYSHIP_URL_MAX_LENGTH = 300
export function parseMyshipUrl(value: unknown): InputResult<string> {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return { error: '請貼上賣貨便賣場連結' }
  if (text.length > MYSHIP_URL_MAX_LENGTH) return { error: `賣場連結最多 ${MYSHIP_URL_MAX_LENGTH} 字` }
  let url: URL
  try {
    url = new URL(text)
  }
  catch {
    return { error: '賣場連結格式不正確' }
  }
  if (url.protocol !== 'https:' || url.hostname !== MYSHIP_HOST || url.port || url.username || url.password) {
    return { error: `只接受 https://${MYSHIP_HOST}/ 開頭的賣貨便賣場連結` }
  }
  return { data: url.toString() }
}

// 付款期限：匯款訂單從下單起算、賣貨便訂單從站長提供賣場連結起算，SHOP_RULES.paymentDeadlineHours 小時（賣貨便逾期不自動取消，見 isOrderExpired）
export function getPaymentDeadline(from: Date): Date {
  return new Date(from.getTime() + SHOP_RULES.paymentDeadlineHours * 60 * 60 * 1000)
}

// 付款期限已過（待付款）：匯款訂單會被系統自動取消；賣貨便訂單只標示已逾期、不自動取消（買家可能剛在賣貨便付款，由站長核對後手動取消）
export function isPaymentOverdue(order: { status: OrderStatus, expiresAt: string | Date | null }, now = new Date()): boolean {
  return order.status === OrderStatus.待付款 && !!order.expiresAt && new Date(order.expiresAt).getTime() <= now.getTime()
}
// 要被系統自動取消的訂單：匯款訂單超過匯款期限；賣貨便訂單只在站長逾時沒提供賣場連結時（此時買家一定還沒付款）
export function isOrderExpired(order: { status: OrderStatus, expiresAt: string | Date | null, paymentMethod?: PaymentMethod | string, myshipUrl?: string | null }, now = new Date()): boolean {
  if (order.paymentMethod === PaymentMethod.賣貨便 && order.myshipUrl) return false
  return isPaymentOverdue(order, now)
}

// 賣貨便訂單提供賣場連結的期限：下單後 SHOP_RULES.myshipLinkHours 小時
export function getMyshipLinkDeadline(from: Date): Date {
  return new Date(from.getTime() + SHOP_RULES.myshipLinkHours * 60 * 60 * 1000)
}

// 待匯款（含追加運費待補匯）時，訂單頁與通知信才顯示收款帳號；賣貨便訂單在賣貨便付款，不顯示
export function needsTransfer(order: Pick<Order, 'status' | 'extraFeePaid' | 'paymentMethod'>): boolean {
  if (order.paymentMethod === PaymentMethod.賣貨便) return false
  return order.status === OrderStatus.待付款 || !order.extraFeePaid
}

// 站長訂單管理的「待處理」：等站長確認入帳、出貨、面交、確認補匯，或賣貨便訂單（要開賣場、到賣貨便核對付款）
export function isOwnerTodoOrder(order: Pick<Order, 'status' | 'shippingMethod' | 'extraFeePaid' | 'extraTransferLast5'>): boolean {
  if ([OrderStatus.待確認入帳, OrderStatus.待出貨, OrderStatus.待面交].includes(order.status)) return true
  if (order.status === OrderStatus.待付款 && isMyshipShipping(order.shippingMethod)) return true
  return !order.extraFeePaid && !!order.extraTransferLast5
}

// 訂單編號：日期＋隨機碼（不可猜），random 由呼叫端傳入（server 用 crypto 產生）
const ORDER_NO_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function formatOrderNo(date: Date, randomBytes: Uint8Array): string {
  const yy = String(date.getFullYear() % 100).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const code = Array.from(randomBytes, byte => ORDER_NO_CHARS[byte % ORDER_NO_CHARS.length]).join('')
  return `${yy}${mm}${dd}-${code}`
}
export function isValidOrderNo(value: unknown): value is string {
  return typeof value === 'string' && /^\d{6}-[A-Z2-9]{8}$/.test(value)
}

// 個資遮罩（站長訂單列表用，明細才顯示完整內容）
export function maskName(name: string): string {
  const chars = Array.from(name)
  if (chars.length <= 1) return name
  if (chars.length === 2) return `${chars[0]}＊`
  return `${chars[0]}${'＊'.repeat(chars.length - 2)}${chars[chars.length - 1]}`
}
export function maskPhone(phone: string): string {
  if (phone.length <= 6) return phone
  return `${phone.slice(0, 4)}${'*'.repeat(phone.length - 7)}${phone.slice(-3)}`
}

// 一般文字欄位：去頭尾空白、統一換行；含控制字元（換行除外）或超過長度回傳錯誤
function cleanText(value: unknown, label: string, maxLength: number, options: { required?: boolean, multiline?: boolean } = {}): InputResult<string | null> {
  if (value !== undefined && value !== null && typeof value !== 'string') return { error: `${label}格式不正確` }
  const text = (value ?? '').replace(/\r\n?/g, '\n').trim()
  if (!text) return options.required ? { error: `請填寫${label}` } : { data: null }
  // eslint-disable-next-line no-control-regex
  const invalid = options.multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/ : /[\u0000-\u001F\u007F]/
  if (invalid.test(text)) return { error: `${label}含有不允許的字元` }
  if (Array.from(text).length > maxLength) return { error: `${label}最多 ${maxLength} 字` }
  return { data: text }
}
export { cleanText as cleanOrderText }

// 手機號碼：只接受台灣手機（超商取貨需要），允許輸入時夾帶空白與連字號
export function normalizeMobilePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const digits = value.replace(/[\s-]/g, '')
  return /^09\d{8}$/.test(digits) ? digits : null
}

// 購物車／結帳的商品清單：數量 1～MAX_ITEM_QUANTITY、同一商品不可重複、最多 MAX_ORDER_ITEMS 種
export function parseCartItems(value: unknown): InputResult<CartItem[]> {
  if (!Array.isArray(value) || !value.length) return { error: '購物車是空的' }
  if (value.length > MAX_ORDER_ITEMS) return { error: `一筆訂單最多 ${MAX_ORDER_ITEMS} 種商品` }
  const items: CartItem[] = []
  for (const raw of value) {
    const listingId = Number((raw as CartItem)?.listingId)
    const quantity = Number((raw as CartItem)?.quantity)
    if (!Number.isInteger(listingId) || listingId <= 0) return { error: '商品不正確' }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) return { error: `商品數量必須是 1～${MAX_ITEM_QUANTITY} 的整數` }
    if (items.some(item => item.listingId === listingId)) return { error: '同一個商品不能重複' }
    items.push({ listingId, quantity })
  }
  return { data: items }
}

export type CheckoutInput = {
  items: CartItem[]
  shippingMethod: ShippingMethod
  receiverName: string
  receiverPhone: string
  cvsStoreId: string | null
  cvsStoreName: string | null
  meetupNote: string | null
  note: string | null
  coupon: CheckoutCoupon | null
  pokeBuyCount: number //洞洞樂金錢加購次數，上限與是否開放由 server 依設定檢查
  useCredit: boolean //是否用購物金折抵
  expectedTotal: number
}

// 結帳表單檢查與轉型（前端與 server 共用，欄位白名單）；面交不帶門市，超商不帶面交說明，賣貨便兩者都不帶（門市在賣貨便選）
export function parseCheckoutInput(body: CheckoutRequest | unknown): InputResult<CheckoutInput> {
  const source = (body ?? {}) as Record<string, unknown>
  const items = parseCartItems(source.items)
  if (items.error !== undefined) return { error: items.error }
  const shippingMethod = source.shippingMethod as ShippingMethod
  if (!Object.values(ShippingMethod).includes(shippingMethod)) return { error: '請選擇取貨方式' }

  const name = cleanText(source.receiverName, '收件人姓名', RECEIVER_NAME_MAX_LENGTH, { required: true })
  if (name.error !== undefined) return { error: name.error }
  const phone = normalizeMobilePhone(source.receiverPhone)
  if (!phone) return { error: '請填寫正確的手機號碼（09 開頭共 10 碼）' }

  let cvsStoreId: string | null = null
  let cvsStoreName: string | null = null
  let meetupNote: string | null = null
  if (isCvsShipping(shippingMethod)) {
    const storeId = typeof source.cvsStoreId === 'string' ? source.cvsStoreId.trim() : ''
    if (!/^\d{5,7}$/.test(storeId)) return { error: '請填寫正確的門市店號（5～7 位數字）' }
    const storeName = cleanText(source.cvsStoreName, '門市名稱', CVS_STORE_NAME_MAX_LENGTH, { required: true })
    if (storeName.error !== undefined) return { error: storeName.error }
    cvsStoreId = storeId
    cvsStoreName = storeName.data
  }
  else if (shippingMethod === ShippingMethod.面交) {
    const meetup = cleanText(source.meetupNote, '希望的面交區域／時段', MEETUP_NOTE_MAX_LENGTH, { required: true, multiline: true })
    if (meetup.error !== undefined) return { error: meetup.error }
    meetupNote = meetup.data
  }
  const note = cleanText(source.note, '備註', ORDER_NOTE_MAX_LENGTH, { multiline: true })
  if (note.error !== undefined) return { error: note.error }
  if (source.agreeTerms !== true) return { error: '請先閱讀並同意服務條款與下單須知' }
  const expectedTotal = Number(source.expectedTotal)
  if (!Number.isInteger(expectedTotal) || expectedTotal < 0) return { error: '訂單金額不正確，請重新整理後再試' }
  const coupon = parseCheckoutCoupon(source.coupon)
  if (coupon.error !== undefined) return { error: coupon.error }
  const pokeBuyCount = source.pokeBuyCount === undefined || source.pokeBuyCount === null ? 0 : Number(source.pokeBuyCount)
  if (!Number.isInteger(pokeBuyCount) || pokeBuyCount < 0 || pokeBuyCount > POKE_BUY_MAX_PER_ORDER_MAX) return { error: '洞洞樂加購次數不正確，請重新選擇' }

  return {
    data: {
      items: items.data,
      shippingMethod,
      receiverName: name.data!,
      receiverPhone: phone,
      cvsStoreId,
      cvsStoreName,
      meetupNote,
      note: note.data,
      coupon: coupon.data,
      pokeBuyCount,
      useCredit: source.useCredit === true,
      expectedTotal,
    },
  }
}

// 結帳選用的優惠券：沒選為 null；code 只保留格式（大小寫、長度）檢查，是否相符由 server 比對
function parseCheckoutCoupon(value: unknown): InputResult<CheckoutCoupon | null> {
  if (value === undefined || value === null) return { data: null }
  const source = value as Record<string, unknown>
  const id = Number(source.id)
  if (!Number.isInteger(id) || id <= 0) return { error: '優惠券不正確，請重新選擇' }
  const code = typeof source.code === 'string' && source.code.trim() ? source.code.trim().toUpperCase().slice(0, 20) : null
  return { data: { id, code } }
}

// 匯款回報：帳號末五碼＋匯款時間（不能是未來時間）
export function parseTransferReport(body: unknown, now = new Date()): InputResult<{ last5: string, at: Date }> {
  const source = (body ?? {}) as Record<string, unknown>
  const last5 = typeof source.transferLast5 === 'string' ? source.transferLast5.trim() : ''
  if (!/^\d{5}$/.test(last5)) return { error: '請填寫匯款帳號末五碼（5 位數字）' }
  const at = new Date(typeof source.transferAt === 'string' ? source.transferAt : NaN)
  if (Number.isNaN(at.getTime())) return { error: '請選擇匯款時間' }
  if (at.getTime() > now.getTime() + 5 * 60 * 1000) return { error: '匯款時間不能晚於現在' }
  return { data: { last5, at } }
}

// 寄件單號：分箱時可填多個，以逗號分隔；optional（賣貨便訂單，貨態由賣貨便通知）時可留空
export function parseTrackingNo(value: unknown, { optional = false }: { optional?: boolean } = {}): InputResult<string | null> {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return optional ? { data: null } : { error: '請填寫寄件單號' }
  const parts = text.split(/[,，\s]+/).filter(Boolean)
  if (parts.length > 10 || parts.some(part => !/^[A-Za-z0-9-]{4,30}$/.test(part))) return { error: '寄件單號只能包含英數字與連字號，多個單號以逗號分隔' }
  return { data: parts.join(', ') }
}

export function parseExtraShippingFee(value: unknown): InputResult<number> {
  const fee = Number(value)
  if (!Number.isInteger(fee) || fee <= 0 || fee > EXTRA_SHIPPING_FEE_MAX) return { error: `追加運費必須是 1～${EXTRA_SHIPPING_FEE_MAX} 的整數` }
  return { data: fee }
}

// 訂單時間顯示（畫面與通知信共用）：一律以台灣時間顯示，到分鐘
// 各 Node／瀏覽器版本的 ICU 在日期與時間之間可能放不換行空白等特殊空白，統一換成一般空白，輸出才會一致
export function formatOrderTime(value: string | Date | null | undefined): string {
  if (!value) return ''
  return new Date(value)
    .toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .replace(/\s/g, ' ')
}

// datetime-local 輸入框的值（瀏覽器本地時間，格式 YYYY-MM-DDTHH:mm）
export function toDateTimeLocalValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// 買家訂單頁的狀態說明：告訴買家現在要做什麼、在等什麼
export function getBuyerOrderHint(order: Pick<Order, 'status' | 'shippingMethod' | 'extraFeePaid' | 'extraTransferLast5' | 'myshipUrl'>): string {
  if (!order.extraFeePaid && order.status !== OrderStatus.待付款) {
    return order.extraTransferLast5 ? '已回報補匯運費，等待賣家確認。' : '賣家追加了運費，請補匯後回報，補足前無法出貨。'
  }
  if (isDigitalOrder(order)) {
    switch (order.status) {
      case OrderStatus.待付款: return '請依下方匯款資訊轉帳，完成後按「回報匯款」；賣家確認入帳後套件會直接派發到您的帳號。'
      case OrderStatus.待確認入帳: return '已收到您的匯款回報，賣家確認入帳後套件會派發到您的帳號並寄信通知。'
      case OrderStatus.已完成: return '套件已派發到您的帳號，到「我的禮物」就能拆開組裝。'
    }
  }
  const myship = isMyshipShipping(order.shippingMethod)
  switch (order.status) {
    case OrderStatus.待付款:
      if (!myship) return '請依下方匯款資訊轉帳，完成後按「回報匯款」。'
      return order.myshipUrl
        ? '請點下方連結到賣貨便下單，付款方式請選線上付款（不接受取貨付款）；賣家確認付款後會為您出貨。'
        : '賣家正在為您開立賣貨便賣場，連結會寄到您的 Email 並顯示在這裡。'
    case OrderStatus.待確認入帳: return '已收到您的匯款回報，賣家確認入帳後會通知您。'
    case OrderStatus.待出貨: return myship ? '已確認付款，賣家正在準備出貨。' : '已確認入帳，賣家正在準備出貨。'
    case OrderStatus.已出貨: return myship
      ? '商品已透過賣貨便寄出，配送進度與到店通知請到賣貨便查詢；取貨後請按「確認收貨」。'
      : '商品已寄出，可用下方寄件單號查詢配送進度；到店後賣家會再通知您，取貨後請按「確認收貨」。'
    case OrderStatus.已到店: return `商品已送達取件門市，請於 ${SHOP_RULES.cvsPickupDays} 天內取貨（實際期限以超商簡訊為準），取貨後請按「確認收貨」。`
    case OrderStatus.待面交: return '已確認入帳，賣家會與您聯繫約定面交時間地點。'
    case OrderStatus.已完成: return '訂單已完成，感謝您的購買。'
    case OrderStatus.已取消: return '訂單已取消。'
    case OrderStatus.已退款: return '訂單已取消並退款。'
    default: return ''
  }
}

// 站長看到的動作名稱：賣貨便訂單的確認入帳叫「確認付款」（在賣貨便核對付款，不是核對匯款）
export function getOwnerActionLabel(order: Pick<Order, 'shippingMethod'>, action: OrderAction): string {
  if (action === OrderAction.確認入帳 && isMyshipShipping(order.shippingMethod)) return '確認付款'
  return getOrderActionLabel(action)
}

// 站長開賣貨便賣場時要填的資料（一鍵複製）：商品、數量、應付金額與訂單編號，賣場金額照應付總額開
export function buildMyshipListingText(order: Pick<Order, 'orderNo' | 'itemsTotal' | 'shippingFee' | 'discount' | 'total'> & Partial<Pick<Order, 'creditUsed' | 'pokeBuyCount' | 'pokeBuyAmount'>> & { items: (Pick<Order['items'][number], 'title' | 'quantity' | 'unitPrice'> & { addOnDiscount?: number })[] }): string {
  const money = (value: number) => `NT$ ${value.toLocaleString('en-US')}`
  return [
    `訂單編號：${order.orderNo}`,
    ...order.items.map(item => `${item.title} × ${item.quantity}（${money(item.unitPrice)} / 件${item.addOnDiscount ? `，加購優惠 -${money(item.addOnDiscount)}` : ''}）`),
    `商品總額：${money(order.itemsTotal)}`,
    `運費：${money(order.shippingFee)}`,
    ...(order.discount ? [`優惠折抵：-${money(order.discount)}`] : []),
    ...(order.creditUsed ? [`購物金折抵：-${money(order.creditUsed)}`] : []),
    ...(order.pokeBuyAmount ? [`洞洞樂加購 ×${order.pokeBuyCount ?? 0}：${money(order.pokeBuyAmount)}`] : []),
    `應付總額：${money(order.total)}`,
  ].join('\n')
}

// 動作的顯示名稱（按鈕文字）：用 OrderAction 的中文鍵名
export function getOrderActionLabel(action: OrderAction): string {
  return (Object.keys(OrderAction) as (keyof typeof OrderAction)[]).find(key => OrderAction[key] === action) ?? action
}
