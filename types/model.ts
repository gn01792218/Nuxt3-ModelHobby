import { type PurchaseInfo } from "./purchaseInfo"
import { type ModelFinishInfo } from "./finishInfo"

export enum Currency{
    RMB = 'rmb',
    TW = 'tw'
}
export enum SizeUnit{
    MM = "mm",
    CM = "cm"
}
export enum ModelType{
    戰車與車輛 = "戰車與車輛",
    飛機 = "飛機",
    船艦 = "船艦",
    火炮 = "火炮",
    兵人 = "兵人",
    科幻 = "科幻",
    工具 = "工具",
    顏料 = "顏料",
    場景 = "場景與配件",
    成品模型 = "成品模型",
    公仔手辦 = "公仔手辦"
}
export enum ModelStatus{
    未入庫,
    未組裝,
    已組裝,
    完成品,
    已賣出
}
export enum Ecommerce{
    淘寶 = "淘寶",
    蝦皮 = "蝦皮",
    露天 = "露天",
    拚多多 = "拚多多",
    實體店面 = "實體店面"
}
export enum SearchModelType{
    Gallery,
    MyModel
}
export declare interface ModelSize{
    unit:SizeUnit,
    width:number,
    length:number,
    height?:number,
}
export declare interface ModelName{
    en?:string,
    zh?:string
}

export declare interface Model{
    id:number,
    userId:string,
    name_zh:string,
    name_en:string,
    display_name?:string,
    article_number?:string,
    brand?:string, //品牌、比例、題材存選項名稱，清單後台可設定（utils/modelOption.ts）
    scale?:string,
    type?:ModelType,
    theme:string,
    size?:ModelSize,
    main_img?:string,
    panting_guid?:string[]
    imgs?:string[],
    videos?:string[], //YouTube 影片 ID
    PD?:Date, //生產日期
    purchase_infos?:PurchaseInfo[]
    finish_infos:ModelFinishInfo[]
    favorites?:{userId:string}[]
}

