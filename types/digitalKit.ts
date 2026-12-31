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

export interface DigitalKit {
    slug: string
    title: string
    summary: string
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
    partCount: number
}

export const KIT_FINISHES = ['matte', 'gloss', 'metal'] as const
export type KitFinish = typeof KIT_FINISHES[number]

export const KIT_MODES = ['free', 'manual'] as const
export type KitMode = typeof KIT_MODES[number]

export const KIT_STAGES = ['cut', 'build', 'paint', 'decal', 'done'] as const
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
    mode: KitMode | null
    stage: KitStage
    cutGates: string[] // 「零件 id:湯口序號」
    sanded: string[] // 已打磨掉湯口痕的零件（選做，沒打磨的零件組裝後看得到小凸點）
    assembled: string[]
    paints: Record<string, KitPaint>
    decals: KitPlacedDecal[]
}

// 收禮者的禮物清單
export interface MyKitGift {
    id: number
    kit: DigitalKitSummary
    message: string
    campaignTitle: string | null // 「買就送」活動送出的：買家看到的活動名稱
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
}

export interface AdminDigitalKit extends DigitalKitSummary {
    retired: boolean // 已從 server/kits 移除（不能試玩，只能收回禮物）
    gifts: AdminKitGift[]
}

export interface KitGrantResult {
    granted: number
    skipped: number
    unavailableUsers: number
}

// 「買就送」活動：期間內成立、含任一活動商品的訂單，站長確認入帳時送套件（每人每盒一份，退款不收回）
export interface KitCampaignInput {
    kitSlug: string
    name: string // 只有站長看得到
    title: string // 買家看到的活動名稱
    message: string // 寫進禮物與通知信的祝福
    isActive: boolean
    startsAt: string // 開始時間（含）
    endsAt: string // 結束時間（不含）
    listingIds: number[]
}

export interface AdminKitCampaign extends KitCampaignInput {
    id: number
    kitTitle: string | null // 套件已下架時是 null
    listedCount: number // 活動商品裡目前上架中的數量（0 代表前台不會宣傳）
    grantedCount: number
    createdAt: string
}

// 前台宣傳用：只帶買家看得到的欄位與上架中的活動商品
export interface KitPromotion {
    id: number
    title: string
    kitSlug: string
    kitTitle: string
    listingIds: number[]
    startsAt: string
    endsAt: string
}
