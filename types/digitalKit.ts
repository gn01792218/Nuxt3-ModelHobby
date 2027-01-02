// 數位組裝套件：套件定義（server/kits/ 底下，只經 API 給收禮者與站長）、組裝進度、送禮紀錄的型別；規則見 docs/digital-kit.md

export type KitVec3 = [number, number, number]
export type KitVec2 = [number, number]

// 零件的基本形狀（座標系：y 朝上、模型正面朝 +z；所有 rotation 的單位是「度」）
export type KitShape =
    | { kind: 'box', size: KitVec3, radius?: number } // radius 有值時為圓角方塊
    | { kind: 'cylinder', radiusTop: number, radiusBottom: number, height: number }
    | { kind: 'sphere', radius: number }
    | { kind: 'capsule', radius: number, length: number }

// 組成零件的一塊形狀：位置與旋轉相對於零件原點；fixedColor 有值時不受上色影響（例如護目鏡、噴嘴）
export interface KitPiece {
    shape: KitShape
    position?: KitVec3
    rotation?: KitVec3
    fixedColor?: string
    glow?: boolean // 固定顏色的部分是否微微發光（例如眼睛）
    zone?: string // 塗裝區：零件有 zones 時，可上色的部分都要指定屬於哪一區
}

// 零件的塗裝區（分色上色）：上色時可以整個零件一起塗，或只塗其中一區
export interface KitPaintZone {
    id: string
    name: string
}

// 可動關節：完成後可以擺姿勢；繞著 pivot（模型座標，預設是零件的組裝位置）沿 axis 旋轉，角度單位是度，往下層零件一起帶動
export interface KitJoint {
    label: string // 例如「砲塔旋轉」
    axis: KitVec3
    pivot?: KitVec3
    min: number
    max: number
}

// 板件：零件透過湯口連在框架上（剪零件畫面依螢幕寬度自動並排或上下排）；bars 是框架內的橫（h）／直（v）料架，湯口往指定方向延伸到最近的料架或外框
export interface KitRunner {
    id: string
    label: string
    color: string // 塑膠原色，板件上的零件預設也是這個顏色
    size: KitVec2 // 寬、高，以板件中心為原點
    bars: { axis: 'h' | 'v', at: number }[]
}

export type KitGateDirection = 'left' | 'right' | 'up' | 'down'

// 湯口：at 是零件邊緣的點（相對於零件在板件上的位置）
export interface KitGate {
    at: KitVec2
    dir: KitGateDirection
}

export interface KitPart {
    id: string
    code: string // 板件上的零件編號，例如 A1
    name: string
    runner: string
    pieces: KitPiece[]
    glb?: { url: string } // 保留給之後用 GLB 檔做的零件，有值時取代 pieces
    runnerPosition: KitVec2
    runnerRotation?: KitVec3
    gates: KitGate[]
    // 組裝後的位置；parent 是要先裝上的零件（例如手臂要先有身體），null 代表可以直接放
    attach: { parent: string | null, position: KitVec3, rotation?: KitVec3 }
    zones?: KitPaintZone[]
    joint?: KitJoint
}

export interface KitStep {
    title: string
    description: string
    partIds: string[]
}

export interface KitPaletteColor {
    id: string
    name: string
    hex: string
}

// 水貼圖案：用結構化設定在瀏覽器端畫出來（utils/kitDecalArt.ts），不接受任意 SVG/HTML
export type KitDecalArt =
    | { kind: 'text', text: string, color: string, outline?: string }
    | { kind: 'stripes', colors: [string, string] }
    | { kind: 'star', color: string, outline?: string }
    | { kind: 'roundel', colors: string[] }
    | { kind: 'chevron', color: string }
    | { kind: 'heart', color: string }

export interface KitDecal {
    id: string
    label: string
    aspect: number // 寬 / 高
    art: KitDecalArt
}

// 產品封繪：用套件本身的 3D 模型畫出完成品，疊上背景與盒繪標示（utils/kitBoxArt.ts），由 npm run kit:box-art 產生靜態圖檔
export interface KitBoxArt {
    seriesNo: string // 例如「No.01」
    tagline: string // 標題下方的一句話
    features: string[] // 盒子上的特色標示，例如「免膠水」「分色零件」
    colors: { top: string, bottom: string, burst: string, accent: string }
    view: KitVec3 // 鏡頭方向（從模型中心往鏡頭）
    paints: Record<string, KitPaint>
    poses: Record<string, number>
    decals: Omit<KitPlacedDecal, 'uid'>[]
}

export interface DigitalKit {
    slug: string
    title: string
    summary: string
    difficulty: number // 難度 1～5 顆星
    boxArt: KitBoxArt
    runners: KitRunner[]
    parts: KitPart[]
    steps: KitStep[]
    palette: KitPaletteColor[]
    decals: KitDecal[]
    decalSize: { min: number, max: number, default: number }
}

// 收禮者與站長列表看得到的套件資訊（不含零件內容）
export interface DigitalKitSummary {
    slug: string
    title: string
    summary: string
    difficulty: number
    partCount: number
}

export const KIT_FINISHES = ['matte', 'gloss', 'metal'] as const
export type KitFinish = typeof KIT_FINISHES[number]

// 剪零件與組裝在同一個階段（畫面可以切換板件／模型）；擺姿勢只在有可動關節的套件出現
export const KIT_STAGES = ['build', 'paint', 'decal', 'pose', 'done'] as const
export type KitStage = typeof KIT_STAGES[number]

export interface KitPaint {
    color: string // 色盤 id
    finish: KitFinish
}

// 貼上的水貼：位置與法線是零件座標（相對於零件原點），piece 是貼在零件的第幾塊形狀上
export interface KitPlacedDecal {
    uid: string
    decalId: string
    partId: string
    piece: number
    position: KitVec3
    normal: KitVec3
    size: number
    angle: number // 度
}

export interface KitProgress {
    stage: KitStage
    cutGates: string[] // 「零件 id:湯口序號」
    sanded: string[] // 已打磨掉湯口痕的零件（選做，沒打磨的零件組裝後看得到小凸點）
    assembled: string[]
    paints: Record<string, KitPaint> // key 是零件 id（整個零件）或「零件 id/塗裝區 id」（只塗這一區，優先於整個零件）
    decals: KitPlacedDecal[]
    poses: Record<string, number> // 可動關節的角度（度），沒有的關節是 0
}

// 收禮者的禮物清單：同一盒可以有好幾份，copyNo 是依收到順序的第幾份、copies 是這盒總共幾份
export interface MyKitGift {
    id: number
    kit: DigitalKitSummary
    title: string // 收禮者自己取的作品名稱，沒取是空字串
    copyNo: number
    copies: number
    message: string
    campaignTitle: string | null // 「買就送」活動送出或節慶禮領到的：會員看到的活動名稱
    createdAt: string
    openedAt: string | null
    completedAt: string | null
}

// 收禮者打開禮物：套件內容＋進度
export interface MyKitGiftDetail extends MyKitGift {
    kitDefinition: DigitalKit
    progress: KitProgress | null
    shareToken: string | null
}

// 公開展示頁
export interface KitShowcase {
    kitDefinition: DigitalKit
    progress: KitProgress
    builderName: string // 收禮者自己設的暱稱，沒設定時為空字串
    completedAt: string | null
}

// 站長後台
export interface AdminKitGift {
    id: number
    userId: string
    email: string
    nickname: string
    message: string
    createdAt: string
    openedAt: string | null
    completedAt: string | null
    shared: boolean
    campaignId: number | null // 「買就送」活動送出的禮物；站長手動送的是 null
    orderNo: string | null // 活動送出的禮物對應的訂單（訂單已刪除時是 null）
    festivalName: string | null // 節慶禮領取的禮物：節慶禮的站長名稱（不是節慶禮領的是 null）
    coinSpent: number | null // 會員用模幣兌換的禮物：花了幾枚（其他來源是 null）
}

export interface AdminDigitalKit extends DigitalKitSummary {
    retired: boolean // 已從 server/kits 移除（不能試玩，只能收回禮物）
    stockLimit: number | null // 限量總數（手動送、所有活動與販售合計），null 不限
    reserved: number // 尚未確認付款的數位套件訂單佔住的份數（算進限量）
    price: number | null // 販售價格，null 沒有設定
    onSale: boolean
    saleNote: string
    coinPrice: number | null // 模幣兌換價，null 不能用模幣兌換
    gifts: AdminKitGift[]
}

// 商店販售的數位套件（公開）：只帶套件摘要、售價、模幣兌換價、說明與是否售完，不帶剩下幾盒與零件內容
export interface ShopKit extends DigitalKitSummary {
    movableParts: string[] // 可動部位名稱（例如「頭部旋轉」）
    decalCount: number
    price: number | null // 現金售價，null 代表沒有上架販售（只能用模幣兌換）
    coinPrice: number | null // 模幣兌換價，null 不能用模幣兌換
    saleNote: string
    soldOut: boolean
}

// 用模幣兌換數位套件的結果：派發的禮物與兌換後的模幣餘額
export interface KitCoinRedeemResult {
    giftId: number
    title: string
    coinPrice: number
    balance: number
}

export interface KitGrantResult {
    granted: number
    unavailableUsers: number
}

// 「買就送」活動：期間內成立、含任一活動商品的訂單，站長確認入帳時送套件（退款不收回）；盒數規則見 utils/kitCampaign.ts 的 getKitCampaignGrantCount
export interface KitCampaignInput {
    kitSlug: string
    name: string // 只有站長看得到
    title: string // 買家看到的活動名稱
    message: string // 寫進禮物與通知信的祝福
    isActive: boolean
    startsAt: string // 開始時間（含）
    endsAt: string // 結束時間（不含）
    listingIds: number[]
    perOrder: number // 每張符合的訂單送幾盒
    perItem: boolean // 依訂單裡活動商品的件數倍增
    perUserLimit: number | null // 同一位買家在這個活動最多拿幾盒，null 不限
}

export interface AdminKitCampaign extends KitCampaignInput {
    id: number
    kitTitle: string | null // 套件已下架時是 null
    listedCount: number // 活動商品裡目前上架中的數量（0 代表前台不會宣傳）
    grantedCount: number
    createdAt: string
}

// 前台宣傳用：只帶買家看得到的欄位與上架中的活動商品（套件送完的活動不宣傳）
export interface KitPromotion {
    id: number
    title: string
    kitSlug: string
    kitTitle: string
    listingIds: number[]
    perOrder: number
    perItem: boolean
    perUserLimit: number | null
    limited: boolean // 套件有沒有設限量（只說有沒有，不公開剩下幾盒）
    startsAt: string
    endsAt: string
}
