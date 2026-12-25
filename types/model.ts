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
export enum ModelBrand{
    TRUMPETER = '小號手_Tumpeter',
    TRUMPETER_HOBBYBOSS = '小號手_HobbyBoss',
    MENG = '萌_Meng',
    ACADEMY = '愛德美_Academy',
    ITALERI = '義大利_Italeri',
    TAMIYA = '田宮_Tamiya',
    HASEGAWA = '長谷川_Hasegawa',
    FUJIMI = '富士美_Fujimi',
    S_MODEL = '六分儀_S-Model',
    MODEL_4D = '4D模型_4D-Model',
    TIGER = '虎牌_Tiger',
    RIICH = '睿智_Riich',
    MODELCOLLECT = '搜模閣_Modelcollect',
    FLVHAWK = '鷹翔_Flvhawk',
    ZVEZDA = '紅星_Zvezda',
    UNIMODEL = 'UM_Unimodel',
    VESPID = '黃蜂_Vespid',
    DRAGON = '威龍_Dragon',
    MOTOR_NUCLEAR = '摩動核_MOTOR_NUCLEAR',
    SPECIALHOBBY = 'SpecialHobby',
    LS = "株式會社LS_Sun Light",
    BANDAI = '萬代_Bandai',
    BORDER_MODEL = '邊境模型_Border model',
    OTHER = '其他_未知品牌'
}
export enum ModelScale{
    S0="無比例",
    S700="1:700",
    S350="1:350",
    S144="1:144",
    S100="1:100",
    S72="1:72",
    S48="1:48",
    S35="1:35",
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
export enum ModelTheme{
    一戰 = "一戰",
    二戰 = "二戰",
    八年抗戰 = "八年抗戰",
    韓戰 = "韓戰",
    第二次中東戰爭 = "第二次中東戰爭",
    越戰 = "越戰",
    現代 = "現代",
    冷戰 = "冷戰",
    機甲 = "機甲",
    鋼彈 = "鋼彈",
    魔戒 = "魔戒",
    其他 = "其他"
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
    brand?:ModelBrand,
    scale?:ModelScale,
    type?:ModelType,
    theme:ModelTheme,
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

