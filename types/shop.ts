import type { Model, ModelStatus } from "./model"
import type { PurchaseInfo } from "./purchaseInfo"

export enum ListingStatus {
    上架中,
    已下架,
    已售完
}

export enum ListingSort {
    最新上架 = "最新上架",
    價格低到高 = "價格：低→高",
    價格高到低 = "價格：高→低"
}

export declare interface Listing {
    id: number
    purchaseInfoId: number
    modelId: number
    title?: string | null
    price: number
    quantity: number
    reserved: number
    description?: string | null
    imgs: string[]
    meetupOnly: boolean
    alsoOnShopee: boolean
    status: ListingStatus
    createdAt: string | Date
    updatedAt: string | Date
    model: Model
    //finishInfo：購買紀錄對應的完成資訊（一對一），沒對應時為 null
    purchaseInfo: Pick<PurchaseInfo, 'id' | 'status' | 'amount'> & { finishInfo?: { id: number, gallery: string[] } | null }
    conditionText?: string | null //只有公開明細 API 會帶，購買紀錄狀態對應的商品狀況文字
    hasContactInfo?: boolean //只有公開明細 API 會帶，賣家是否已設定聯絡資訊（不帶內容本身）
}

// 公開商品 API（列表、明細）回傳的商品：拿掉 owner 內部欄位，前台元件一律用這個型別
export type PublicListing = Omit<Listing, 'purchaseInfoId' | 'alsoOnShopee'>

// 賣家聯絡資訊（全站一份）
export declare interface ShopContactInfo {
    lineId: string
    email: string
    phone: string
}

export declare interface ListingFormRequest {
    purchaseInfoId: number
    title?: string | null
    price: number
    quantity: number
    description?: string | null
    imgs: string[]
    meetupOnly: boolean
    alsoOnShopee: boolean
    status: ListingStatus
}

// 批次上架：描述與狀態整批共用，售價/數量/僅限面交/同時掛蝦皮逐筆設定；不開放標題與實拍照（之後逐筆編輯）
export declare interface BatchListingItem {
    purchaseInfoId: number
    price: number
    quantity: number
    meetupOnly: boolean
    alsoOnShopee: boolean
}
export declare interface BatchListingRequest {
    description?: string | null
    status: ListingStatus
    items: BatchListingItem[]
}
// 能建的先建：合法的建立、不合法的回傳原因，前端留在批次彈窗讓使用者修正
export declare interface BatchListingResult {
    created: Listing[]
    failed: { purchaseInfoId: number, message: string }[]
}

// 批次上架的售價規則：購買單價（台幣）× 倍率，或 + 固定金額
export enum PriceRuleMode {
    倍率 = 'multiply',
    加固定金額 = 'add',
}
export declare interface PriceRule {
    mode: PriceRuleMode
    value: number
}

// 上架表單的來源：從購買紀錄新增，或編輯既有商品（listing 有值）
export declare interface ListingFormSource {
    model: Pick<Model, 'id' | 'name_zh' | 'display_name'>
    purchaseInfo: Pick<PurchaseInfo, 'id' | 'status' | 'amount'>
    listing?: Listing
}

// 商品狀況文字：依購買紀錄狀態各一段
export declare interface ListingConditionText {
    status: ModelStatus
    content: string
}

// 商品描述常用訊息範本
export declare interface ListingTemplate {
    id: number
    title: string
    content: string
}
export declare interface ListingTemplateRequest {
    title: string
    content: string
}

export declare interface ShippingFeeTier {
    maxAmount: number | null //null 代表以上不限
    fee: number
}
