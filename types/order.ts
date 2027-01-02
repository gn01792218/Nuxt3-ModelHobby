import type { PokeOrderPrize } from './pokeGame'
import type { ShippingFeeTable, ShippingMethod } from "~/data/shop"
import type { ShopVacation } from "~/utils/shopVacation"
import type { PokeBuyOffer } from "~/utils/storeCredit"
import type { CheckoutCoupon } from "./coupon"
import type { AddOnOffer } from "./addOn"
import type { PublicListingSummary } from "./shop"

// 訂單狀態（資料庫存數字）：流程與可執行的動作見 utils/order.ts 的 ORDER_ACTION_RULES
// 數字已存進資料庫，新增狀態一律加在最後，不要插在中間或調整順序
export enum OrderStatus {
    待付款,
    待確認入帳,
    待出貨,
    已出貨,
    待面交,
    已完成,
    已取消,
    已退款,
    已到店, //交貨便／店到店：站長看到到店通知後手動標記，提醒買家取貨
}

// 付款方式：銀行轉帳（面交、交貨便、店到店都先匯款），或取貨方式選 7-11 賣貨便時在賣貨便線上付款（由取貨方式決定，見 getPaymentMethod）
export enum PaymentMethod {
    匯款 = 'transfer',
    賣貨便 = 'myship',
}

// 訂單動作：買家與站長各自能做的動作，權限與狀態限制見 utils/order.ts 的 ORDER_ACTION_RULES
export enum OrderAction {
    回報匯款 = 'report-transfer',
    買家取消 = 'cancel',
    確認收貨 = 'confirm-received',
    回報補匯 = 'report-extra-fee',
    確認入帳 = 'confirm-payment',
    出貨 = 'ship',
    面交完成 = 'complete-meetup',
    標記完成 = 'complete',
    站長取消 = 'owner-cancel',
    退款 = 'refund',
    追加運費 = 'add-extra-fee',
    確認補匯 = 'confirm-extra-fee',
    約定面交 = 'set-meetup',
    站長備註 = 'admin-note',
    提供賣場連結 = 'set-myship-url',
    標記到店 = 'mark-arrived',
}

export type OrderActor = 'buyer' | 'owner'

// 購物車（存在瀏覽器）：只記商品 id 與數量，價格與庫存一律向 server 重新取得
export declare interface CartItem {
    listingId: number
    quantity: number
}

export declare interface OrderItem {
    id: number
    listingId: number | null
    modelId: number | null //數位套件明細為 null
    kitSlug: string | null //數位套件明細：套件代碼（圖片用套件封繪、連到商店的套件頁）
    title: string
    unitPrice: number
    quantity: number
    image: string | null
    imageType: OrderItemImageType | null
    meetupOnly: boolean
    addOnQuantity: number //以加購價計算的件數（其餘照 unitPrice 原價）
    addOnDiscount: number //加購價比原價少收的金額（整列合計）；這一列實收 = unitPrice × quantity − addOnDiscount
    addOnTitle: string | null //套用的加購活動名稱（下單當下的快照）
}
export type OrderItemImageType = 'finish' | 'main'

// 下單者看得到的訂單（不含站長備註與庫存來源等內部欄位）
export declare interface Order {
    id: number
    orderNo: string
    status: OrderStatus
    itemsTotal: number
    shippingFee: number
    extraShippingFee: number
    extraFeeNote: string | null
    extraFeePaid: boolean
    extraTransferLast5: string | null
    extraTransferAt: string | null
    total: number
    receiverName: string
    receiverPhone: string
    receiverEmail: string
    shippingMethod: ShippingMethod
    paymentMethod: PaymentMethod
    cvsStoreId: string | null
    cvsStoreName: string | null
    meetupNote: string | null
    meetupDate: string | null
    meetupPlace: string | null
    trackingNo: string | null
    myshipUrl: string | null //站長開的賣貨便賣場連結（只有賣貨便訂單）
    transferLast5: string | null
    transferAt: string | null
    paidAt: string | null
    expiresAt: string | null
    shippedAt: string | null
    arrivedAt: string | null //站長標記商品已到取件門市的時間（交貨便／店到店）
    completedAt: string | null
    cancelledAt: string | null
    cancelReason: string | null
    note: string | null
    couponTitle: string | null //使用的優惠券名稱（下單當下的快照）
    discount: number //優惠折抵金額
    creditUsed: number //購物金折抵金額
    pokeBuyCount: number //洞洞樂金錢加購次數
    pokeBuyAmount: number //洞洞樂金錢加購金額（併入應付總額，確認入帳後變成同額購物金）
    noRefundAgreedAt: string | null //數位套件訂單：買家勾選同意不可退款的時間
    createdAt: string
    items: OrderItem[]
}

// 站長版訂單：多帶站長備註、下單者 id 與明細的庫存來源
export declare interface AdminOrderItem extends OrderItem {
    sourcePurchaseInfoId: number | null //數位套件明細為 null
    soldPurchaseInfoId: number | null
    alsoOnShopee: boolean //商品同時掛蝦皮時提醒站長調整蝦皮庫存
    discountShare: number //這一列分攤的優惠折抵（整列合計），確認入帳時賣出價扣掉這部分
}
export declare interface AdminOrder extends Omit<Order, 'items'> {
    userId: string
    adminNote: string | null
    items: AdminOrderItem[]
    pokePrizes: PokeOrderPrize[] //隨單一起寄出的洞洞樂獎品
}

// 買家匯款用的收款帳號欄位（買家只看得到使用中那組的這幾個欄位）
export declare interface ShopPaymentInfo {
    bankCode: string
    bankName: string
    accountNo: string
    accountName: string
}

// 站長新增/編輯收款帳號送出的內容；label 是站長自己辨識用的名稱，不給買家看
export declare interface PaymentAccountInput extends ShopPaymentInfo {
    label: string
}

// 站長管理的收款帳號（可存多組，同時最多一組使用中）
export declare interface ShopPaymentAccount extends PaymentAccountInput {
    id: number
    isActive: boolean
}

// 站長讀取收款帳號設定（各個寫入 API 也回傳這個）：附上目前待匯款（含待補運費）的訂單數
// activeInfoChanged 只有寫入 API 會帶：這次寫入是否讓買家看到的使用中帳號（代碼、帳號、戶名）改變，依資料庫實際結果
export declare interface PaymentAccountSetting {
    accounts: ShopPaymentAccount[]
    pendingTransferOrders: number
    activeInfoChanged?: boolean
}

// 訂單明細 API：待匯款（含待補運費）時才帶收款帳號
export declare interface OrderDetailResponse {
    order: Order
    paymentInfo: ShopPaymentInfo | null
    pokeChances: { awarded: number, revoked: boolean } | null //確認入帳時送的洞洞樂次數（退款後 revoked 為 true）；沒送為 null
    pokePrizes: PokeOrderPrize[] //隨這筆訂單一起寄出的洞洞樂獎品
}

export declare interface CheckoutRequest {
    items: CartItem[]
    shippingMethod: ShippingMethod
    receiverName: string
    receiverPhone: string
    cvsStoreId?: string | null
    cvsStoreName?: string | null
    meetupNote?: string | null
    note?: string | null
    coupon?: CheckoutCoupon | null //選用的優惠券（一筆最多一張）
    pokeBuyCount?: number //洞洞樂金錢加購次數（每次付的錢確認入帳後變成同額購物金＋1 次）
    useCredit?: boolean //用購物金折抵商品金額
    agreeTerms: boolean
    expectedTotal: number //結帳頁看到的應付總額，與 server 重新計算的不同時回 409，避免價格變動後照舊下單
}

// 數位套件結帳（獨立結帳：只能匯款、派發到下單者自己的帳號，沒有收件人與運費，不適用優惠券與加購）
export declare interface KitCheckoutRequest {
    kitSlug: string
    quantity: number
    note?: string | null
    agreeTerms: boolean
    agreeNoRefund: boolean //同意數位商品付款派發後不可退款
    expectedTotal: number
}

// 訂單動作的附帶欄位：依動作取用，其餘忽略
export declare interface OrderActionRequest {
    action: OrderAction
    transferLast5?: string
    transferAt?: string
    trackingNo?: string
    myshipUrl?: string
    meetupDate?: string
    meetupPlace?: string
    extraShippingFee?: number
    extraFeeNote?: string
    cancelReason?: string
    adminNote?: string
}

// 買家尚未確認付款的訂單筆數、商品合計件數與待付款的賣貨便筆數（下單檢查與結帳頁共用）
export declare interface UserHoldStatus {
    pendingOrders: number
    pendingMyshipOrders: number
    heldQuantity: number
}

// 結帳頁狀態：賣家是否有使用中的收款帳號（只有布林值，不帶帳號內容）、登入者的待付款狀況與各項上限
export declare interface CheckoutStatus extends UserHoldStatus {
    paymentReady: boolean
    maxPendingOrders: number
    maxHeldQuantity: number
    maxPendingMyshipOrders: number
}

// 結帳頁一次載入的資料（GET /api/shop/checkout-data）：公開商品、結帳狀態、運費級距表、進行中的加購活動、全站休假設定（沒開啟或讀取失敗時為 null）
export declare interface CheckoutData {
    listings: PublicListingSummary[]
    status: CheckoutStatus
    feeTable: ShippingFeeTable
    addOnOffers: AddOnOffer[]
    siteVacation: ShopVacation | null
    pokePrizes: PokeOrderPrize[] //洞洞樂等著寄的實體獎品，下單時一起附到這筆訂單
    storeCredit: number //登入者可用的購物金餘額（負數當 0）
    pokeBuy: PokeBuyOffer | null //洞洞樂金錢加購（最新設定，沒開放為 null）
}
