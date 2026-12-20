// 浮水印擺放位置（九宮格）
export enum WatermarkPosition {
    TopLeft = 'top-left',
    Top = 'top',
    TopRight = 'top-right',
    Left = 'left',
    Center = 'center',
    Right = 'right',
    BottomLeft = 'bottom-left',
    Bottom = 'bottom',
    BottomRight = 'bottom-right',
}

export enum WatermarkMode {
    Text = 'text',
    Logo = 'logo',
}

export enum WatermarkFont {
    Sans = 'sans-serif',
    Serif = 'serif',
    Mono = 'monospace',
}

// 浮水印樣式；百分比欄位都以整數存
export declare interface WatermarkSetting {
    mode: WatermarkMode
    text: string
    textColor: string //#rrggbb
    fontFamily: WatermarkFont
    fontBold: boolean
    logoUrl: string //Logo 在 R2 的網址，空字串代表沒上傳
    position: WatermarkPosition //預設位置，每張圖可另外選
    tile: boolean //平鋪重複整張圖
    tileGap: number //平鋪間距，浮水印寬高的百分比
    scale: number //浮水印寬度占圖片寬度的百分比
    opacity: number //不透明度百分比
    rotation: number //旋轉角度（度）
    margin: number //距離圖片邊緣，圖片短邊的百分比
}

// 一組已儲存的浮水印（可存多組，限站長讀寫），其中一組是預設
export declare interface Watermark extends WatermarkSetting {
    id: number
    name: string
    isDefault: boolean
}

// 浮水印編輯彈窗要帶入的內容：id 為 null 代表新增（含複製），logo 是複製時另外取回、還沒上傳的 Logo 檔
export declare interface WatermarkFormSource {
    id: number | null
    name: string
    setting: WatermarkSetting
    logo: File | null
}
