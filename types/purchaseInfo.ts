import { Ecommerce, Currency, ModelStatus } from "./model"
// 賣出通路：資料庫存英文代碼，介面顯示中文（getSellingChannelLabel）；「其他」可另填說明
export enum SellingChannel{
    本站 = 'site',
    蝦皮 = 'shopee',
    面交 = 'meetup',
    其他 = 'other',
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
}
export declare interface UpdatePurchaseInfoRequest{
    status?:ModelStatus,
    e_commerce_name?:Ecommerce,
    currency?:Currency,
    price?:number,
    exchangeRate?:number|null,
    sellingPrice:number,
    sellingCurrency?:Currency,
    sellingExchangeRate?:number|null,
    amount?:number,
    shop_name?:string,
    purchase_date?:Date|null,
    sellingDate?:Date|null,
    sellingChannel?:SellingChannel|null,
    sellingChannelNote?:string|null,
    note?:string|null,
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
    sellingChannel?:SellingChannel|null,
    sellingChannelNote?:string|null,
}
