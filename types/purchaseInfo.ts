import { Ecommerce, Currency, ModelStatus } from "./model"
// 賣出通路：資料庫存英文代碼，介面顯示中文（getSellingChannelLabel）；「其他」可另填說明
export enum SellingChannel{
    本站 = 'site',
    蝦皮 = 'shopee',
    面交 = 'meetup',
    其他 = 'other',
}
// 購買紀錄的追加金額（例如加買的蝕刻片）：以每件計，單件成本 = 購買單價 + 追加金額（useProfit 的 getUnitCostTWD）
export declare interface PurchaseExtraCost{
    id?:number,
    name:string,
    price:number|null,
    currency:Currency,
    exchangeRate?:number|null,
    date?:Date|string|null,
}
// 賣出手續費（例如平台成交手續費、金流服務費）：整筆賣出的總額，幣種與匯率跟賣出價相同；毛利扣掉手續費（useProfit 的 getSellingFeeTWD）
export declare interface PurchaseSellingFee{
    id?:number,
    name:string,
    price:number|null,
}
export declare interface PurchaseInfo{
    id:number,
    status:ModelStatus,
    e_commerce_name:Ecommerce,
    currency:Currency,
    price:number,
    exchangeRate?:number|null,
    sellingPrice:number,
    sellingCurrency:Currency,
    sellingExchangeRate?:number|null,
    amount:number,
    shop_name?:string,
    purchase_date?:Date|null,
    sellingDate?:Date|null,
    sellingChannel?:SellingChannel|null, //賣出通路，null 代表未記錄；只有站長版資料會帶
    sellingChannelNote?:string|null, //通路為「其他」時的說明
    note?:string|null, //站長備註（多行純文字）；只有站長版資料會帶
    extraCosts?:PurchaseExtraCost[], //追加金額；只有站長版資料會帶
    sellingFees?:PurchaseSellingFee[], //賣出手續費；只有站長版資料會帶
    sellingNote?:string|null, //賣出備註（多行純文字）；只有站長版資料會帶
    finishInfoId?:number|null, //對應的完成資訊（多對一、可不填）；只有站長版模型資料會帶，只能透過完成資訊表單或對應 API 修改
}
export declare interface CreatePurchaseInfoRequest{
    status:ModelStatus,
    e_commerce_name:Ecommerce,
    currency:Currency,
    price:number,
    exchangeRate?:number|null,
    sellingPrice:number,
    sellingCurrency:Currency,
    sellingExchangeRate?:number|null,
    amount:number,
    shop_name?:string,
    purchase_date?:Date|null,
    sellingDate?:Date|null,
    note?:string|null,
    extraCosts?:PurchaseExtraCost[],
    sellingFees?:PurchaseSellingFee[],
    sellingNote?:string|null,
}
export declare interface UpdatePurchaseInfoRequest{
    status?:ModelStatus,
    e_commerce_name?:Ecommerce,
    currency?:Currency,
    price?:number,
    exchangeRate?:number|null,
    sellingPrice?:number,
    sellingCurrency?:Currency,
    sellingExchangeRate?:number|null,
    amount?:number,
    shop_name?:string,
    purchase_date?:Date|null,
    sellingDate?:Date|null,
    sellingChannel?:SellingChannel|null,
    sellingChannelNote?:string|null,
    note?:string|null,
    extraCosts?:PurchaseExtraCost[],
    sellingFees?:PurchaseSellingFee[],
    sellingNote?:string|null,
}
export declare interface SplitPurchaseInfoRequest{
    amount:number,
    status:ModelStatus,
}
export declare interface SplitPurchaseInfoResponse{
    origin:PurchaseInfo,
    created:PurchaseInfo,
}

// 購買紀錄表單：新增時的欄位，加上只有修改時才填的賣出通路
export declare type PurchaseInfoForm = CreatePurchaseInfoRequest & {
    extraCosts:PurchaseExtraCost[], //表單一律帶清單（沒有就是空陣列），整份送出取代原本的追加金額
    sellingFees:PurchaseSellingFee[], //同上，整份送出取代原本的賣出手續費
    sellingChannel?:SellingChannel|null,
    sellingChannelNote?:string|null,
}
