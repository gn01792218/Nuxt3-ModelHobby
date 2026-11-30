import type { ShippingFeeTier } from "~/types/shop"

// 下單須知用到的數字，文案一律從這裡帶入
export const SHOP_RULES = {
    paymentDeadlineHours: 24,
    cvsCompensationLimit: 5000,
    cvsPickupDays: 7,
    meetupCity: "台中市",
}

export enum ShippingMethod {
    面交 = "面交",
    SEVEN_ELEVEN = "7-11",
    全家 = "全家",
}

// 超商運費依商品總額（申報價值）級距計算，整筆訂單收一次；超商調價時只改這裡
export const SHIPPING_FEE_TABLE: Record<ShippingMethod.SEVEN_ELEVEN | ShippingMethod.全家, ShippingFeeTier[]> = {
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
}

export const CVS_STORE_SEARCH_LINKS = [
    { label: "7-11 門市查詢", url: "https://emap.pcsc.com.tw/" },
    { label: "全家門市查詢", url: "https://www.family.com.tw/Marketing/zh/Map" },
]
