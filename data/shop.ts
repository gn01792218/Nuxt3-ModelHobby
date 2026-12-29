import type { ShippingFeeTier } from "~/types/shop"

// 下單須知用到的數字，文案一律從這裡帶入
export const SHOP_RULES = {
    paymentDeadlineHours: 24,
    myshipLinkHours: 48, //賣貨便訂單下單後站長要在幾小時內提供賣場連結，逾時自動取消（避免未付款的訂單無限期佔住商品）
    cvsCompensationLimit: 5000,
    cvsPickupDays: 7,
    meetupCity: "台中市",
}

export enum ShippingMethod {
    面交 = "面交",
    SEVEN_ELEVEN = "7-11",
    全家 = "全家",
    賣貨便 = "賣貨便", //7-11 賣貨便：站長另開賣貨便賣場，買家在賣貨便選門市並線上付款
}

export type CvsShippingMethod = ShippingMethod.SEVEN_ELEVEN | ShippingMethod.全家
export const CVS_SHIPPING_METHODS: CvsShippingMethod[] = [ShippingMethod.SEVEN_ELEVEN, ShippingMethod.全家]
// 全部取貨方式（後台啟用開關、條款頁的完整說明依這個順序列出）
export const ALL_SHIPPING_METHODS: ShippingMethod[] = Object.values(ShippingMethod)
// 運費表：超商（交貨便／店到店）依商品總額（申報價值）級距計算，賣貨便每筆固定運費；都是整筆訂單收一次
// disabledMethods：站長在後台關閉的取貨方式（結帳不提供，至少留一種啟用）；關閉的方式仍保留運費設定，重新啟用時照用
export type ShippingFeeTable = Record<CvsShippingMethod, ShippingFeeTier[]> & { [ShippingMethod.賣貨便]: number, disabledMethods: ShippingMethod[] }

// 站長還沒在後台「運費設定」存過費率時用的預設表；實際費率存在資料庫（server/utils/shippingFee.ts）
export const DEFAULT_SHIPPING_FEE_TABLE: ShippingFeeTable = {
    [ShippingMethod.SEVEN_ELEVEN]: [
        { maxAmount: 1000, fee: 60 },
        { maxAmount: 2000, fee: 70 },
        { maxAmount: 3000, fee: 80 },
        { maxAmount: 4000, fee: 90 },
        { maxAmount: null, fee: 100 },
    ],
    [ShippingMethod.全家]: [
        { maxAmount: 1000, fee: 60 },
        { maxAmount: 2000, fee: 70 },
        { maxAmount: 3000, fee: 70 },
        { maxAmount: 4000, fee: 80 },
        { maxAmount: null, fee: 80 },
    ],
    [ShippingMethod.賣貨便]: 60,
    disabledMethods: [],
}

export const CVS_STORE_SEARCH_LINKS = [
    { label: "7-11 門市查詢", url: "https://emap.pcsc.com.tw/" },
    { label: "全家門市查詢", url: "https://www.family.com.tw/Marketing/zh/Map" },
]

// 交貨便／店到店的官方貨態查詢頁（買家自己輸入寄件單號查詢；7-11 有驗證碼，無法用網址帶入單號）
export const CVS_TRACKING_LINKS: Record<CvsShippingMethod, { label: string, url: string }> = {
    [ShippingMethod.SEVEN_ELEVEN]: { label: "7-11 貨態查詢", url: "https://eservice.7-11.com.tw/e-tracking/search.aspx" },
    [ShippingMethod.全家]: { label: "全家包裹查詢", url: "https://fmec.famiport.com.tw/FP_Entrance/QueryBox" },
}

// 賣貨便賣場連結只接受這個網域（https），避免貼錯或帳號被盜時把釣魚連結寄給買家
export const MYSHIP_HOST = "myship.7-11.com.tw"
