import type { Currency, Model, ModelStatus } from "./model"
import type { PurchaseInfo, PurchaseSellingFee, SellingChannel } from "./purchaseInfo"
import type { ShopVacation } from "~/utils/shopVacation"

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

// 購買紀錄對應的完成資訊（商品 API 與對應 API 回傳）：照片、影片給商品圖片用，作者給標題與分享文字用（getListingAuthors）
export declare interface LinkedFinishInfo {
    id: number
    gallery: string[]
    videos?: string[]
    creatorId?: number | null
    authorName?: string | null
}

export declare interface Listing {
    id: number
    purchaseInfoId: number
    modelId: number
    title?: string | null
    price: number
    shopeePrice?: number | null //蝦皮售價（手動覆寫，owner 內部欄位）；null 代表依蝦皮匯出設定的加價規則計算，實際值用 getPlatformPrice
    quantity: number
    reserved: number
    description?: string | null
    imgs: string[]
    videos?: string[] //YouTube 影片 ID
    meetupOnly: boolean
    alsoOnShopee: boolean
    coinReward?: number | null //買一件回饋幾枚模幣（固定枚數，公開）；null 依全站回饋比例計算，0 代表不回饋；顯示用 getListingCoinReward
    status: ListingStatus
    createdAt: string | Date
    updatedAt: string | Date
    model: Model
    //finishInfo：購買紀錄對應的完成資訊，沒對應時為 null
    purchaseInfo: Pick<PurchaseInfo, 'id' | 'status' | 'amount'> & { finishInfo?: LinkedFinishInfo | null }
    conditionText?: string | null //只有公開明細 API 會帶，購買紀錄狀態對應的商品狀況文字
    hasContactInfo?: boolean //只有公開明細 API 會帶，賣家是否已設定聯絡資訊（不帶內容本身）
}

// 商品同時販售的外部電商平台：新增平台時加在這裡，並在 utils/platformPrice.ts 的 PLATFORM_LISTING_FIELDS 對應商品欄位
export enum SalesPlatform {
    蝦皮 = 'shopee',
}
// 外部平台的售價（前台比價用）
export declare interface PlatformPrice {
    platform: SalesPlatform
    price: number
}
// 各平台的加價規則，null 或沒有代表與本站售價相同
export type PlatformPriceRules = Partial<Record<SalesPlatform, PriceRule | null>>

// 公開商品 API（列表、明細）回傳的商品：拿掉 owner 內部欄位，前台元件一律用這個型別
// platformPrices：有同時掛該平台且售價高於本站的外部平台售價（高到低），前台用來顯示比價
// sellerVacation：賣家（模型建立者）開啟中的休假設定，沒開啟為 null；是否休假中與全站休假一起用 useShopVacation 判斷
export type PublicListing = Omit<Listing, 'purchaseInfoId' | 'alsoOnShopee' | 'shopeePrice'> & { platformPrices: PlatformPrice[], sellerVacation?: ShopVacation | null }
// 公開商品列表 API 回傳的商品：不含富文本描述（列表用不到、描述只在明細 API 帶），只用列表資料的元件一律用這個型別
export type PublicListingSummary = Omit<PublicListing, 'description'>

// 賣家聯絡資訊（全站一份）
export declare interface ShopContactInfo {
    lineId: string
    email: string
    phone: string
    buyMessage: string //聯絡購買訊息的開頭，空字串代表用預設開頭
}

// 蝦皮批次上架 Excel 匯出設定（全站一份）：categoryId 空字串代表不填分類，channels 為預設開啟的物流名稱（對應範本第 3 列）
// priceRule：蝦皮售價的加價規則（本站售價 × 倍率或 + 固定金額），null 代表蝦皮售價與本站相同
export declare interface ShopeeExportSetting {
    categoryId: string
    channels: string[]
    priceRule: PriceRule | null
}

// 已儲存的蝦皮範本（全站一份，限 owner）：設定彈窗只讀檔名與儲存時間，匯出時才讀檔案內容（data 為 base64）
export declare interface ShopeeExportTemplateInfo {
    fileName: string
    updatedAt: string
}
export declare interface ShopeeExportTemplateFile extends ShopeeExportTemplateInfo {
    data: string
}
export declare interface ShopeeExportTemplateRequest {
    fileName: string
    data: string
}

export declare interface ListingFormRequest {
    purchaseInfoId: number
    title?: string | null
    price: number
    shopeePrice: number | null
    coinReward: number | null //每件回饋幾枚模幣，null 依全站回饋比例，0 不回饋
    quantity: number
    description?: string | null
    imgs: string[]
    videos: string[] //YouTube 影片 ID
    meetupOnly: boolean
    alsoOnShopee: boolean
    status: ListingStatus
}

// 批次上架：描述與狀態整批共用，售價/數量/僅限面交/同時掛蝦皮逐筆設定；不開放標題與實拍照（之後逐筆編輯）
export declare interface BatchListingItem {
    purchaseInfoId: number
    price: number
    shopeePrice: number | null
    coinReward: number | null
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

// 批次編輯已上架商品：售價/數量/僅限面交/同時掛蝦皮/狀態逐筆設定（已售完的商品狀態維持已售完）
// 描述整批共用：沒帶 description 代表不改，有帶（含 null）就整段取代所有商品的描述；標題、實拍照、影片不在批次範圍
export declare interface BatchEditListingItem {
    id: number
    price: number
    shopeePrice: number | null
    coinReward: number | null
    quantity: number
    meetupOnly: boolean
    alsoOnShopee: boolean
    status: ListingStatus
}
export declare interface BatchEditListingRequest {
    description?: string | null
    items: BatchEditListingItem[]
}
// 能存的先存：合法的更新、不合法的回傳原因；orphanDescriptionImages 為描述被取代後沒有任何地方引用的舊描述插圖（前端在成功後刪 R2）
export declare interface BatchEditListingResult {
    updated: Listing[]
    failed: { id: number, message: string }[]
    orphanDescriptionImages: string[]
}

// 售價規則：基準價 × 倍率，或 + 固定金額（批次上架以購買單價為基準、蝦皮售價以本站售價為基準）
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
    model: Pick<Model, 'id' | 'name_zh' | 'display_name'> & Partial<Pick<Model, 'finish_infos'>> //有帶 finish_infos 時，表單會提醒對應完成資訊
    //對應的完成資訊：站長版購買紀錄帶 finishInfoId，商品的購買紀錄帶 finishInfo（用 getPurchaseInfoFinishInfoId 讀）
    purchaseInfo: Pick<PurchaseInfo, 'id' | 'status' | 'amount' | 'finishInfoId'> & { finishInfo?: LinkedFinishInfo | null }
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

// 賣出商品：賣價為單價，sellingDate 為 ISO 字串
export declare interface SellListingRequest {
    quantity: number
    sellingPrice: number | null
    sellingCurrency: Currency
    sellingExchangeRate?: number | null
    sellingDate: string | Date | null
    sellingChannel: SellingChannel
    sellingChannelNote?: string | null
    sellingFees?: PurchaseSellingFee[]
    sellingNote?: string | null
}
// purchaseInfos：這次異動的購買紀錄（原紀錄，部分賣出時另含拆出的已賣出紀錄），呼叫端依 id 取代或新增
export declare interface SellListingResponse {
    listing: Listing
    purchaseInfos: PurchaseInfo[]
}
