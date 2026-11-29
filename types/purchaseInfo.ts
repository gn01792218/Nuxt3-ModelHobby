import { Ecommerce, Currency, ModelStatus } from "./model"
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
    purchase_date?:Date,
    sellingDate?:Date,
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
    purchase_date?:Date,
    sellingDate?:Date,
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
    purchase_date?:Date,
    sellingDate?:Date,
}
export declare interface SplitPurchaseInfoRequest{
    amount:number,
    status:ModelStatus,
}
export declare interface SplitPurchaseInfoResponse{
    origin:PurchaseInfo,
    created:PurchaseInfo,
}

