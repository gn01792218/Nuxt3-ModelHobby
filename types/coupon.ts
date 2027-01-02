// 優惠券：規則與計算見 utils/coupon.ts，流程見 docs/coupon.md

// 發放方式
export enum CouponDistribution {
    優惠碼 = 'code', //公開優惠碼：結帳時輸入
    會員專屬 = 'member', //站長發給指定會員
    自動套用 = 'auto', //符合條件就列為可用，不用輸入代碼
}

// 折扣方式
export enum CouponDiscountType {
    折抵金額 = 'amount',
    百分比折扣 = 'percent', //discountValue 是折掉的百分比，10 代表打 9 折
    免運費 = 'free-shipping', //折抵基本運費（不含站長事後追加的運費）
    只送模幣 = 'coin', //不折價、只送 coinBonus 枚模幣：優惠碼在優惠券頁輸入領取、會員專屬券發放時就入帳，結帳不能用
}

// 適用範圍：全部空陣列代表全店；不同欄位之間要全部符合、同一欄位內符合任一個即可
export declare interface CouponScope {
    listingIds: number[]
    brands: string[]
    types: string[]
    scales: string[]
    themes: string[]
    statuses: number[] //購買紀錄狀態（ModelStatus），只會是可上架的狀態
}

// 計算折扣用到的規則
export declare interface CouponRule {
    discountType: CouponDiscountType
    discountValue: number
    maxDiscount: number | null
    minSpend: number
    scope: CouponScope
    coinBonus: number //另送幾枚模幣：一般券在用券的訂單完成時入帳，只送模幣的券在領取或發放時入帳
}

// 判斷能不能用（期間、次數）用到的欄位
export declare interface CouponLimits {
    isActive: boolean
    startsAt: string | Date | null
    endsAt: string | Date | null
    totalLimit: number | null
    perUserLimit: number | null
    usedCount: number
}

// 站長新增/編輯送出的內容
export declare interface CouponInput extends CouponRule {
    name: string
    title: string
    description: string
    distribution: CouponDistribution
    code: string | null
    startsAt: string | null
    endsAt: string | null
    totalLimit: number | null
    perUserLimit: number | null
    promote: boolean
    isActive: boolean
}

// 站長後台的優惠券（含使用次數與發放人數）
export declare interface AdminCoupon extends Omit<CouponInput, 'startsAt' | 'endsAt'> {
    id: number
    startsAt: string | null
    endsAt: string | null
    usedCount: number
    grantCount: number
    createdAt: string
}

// 站長看單一優惠券的發放與使用紀錄
export declare interface AdminCouponGrant {
    id: number
    userId: string
    email: string
    createdAt: string
    usedCount: number
}
export declare interface AdminCouponRedemption {
    id: number
    orderNo: string | null //只送模幣的券領取或發放時沒有訂單
    email: string
    discount: number
    createdAt: string
    releasedAt: string | null //確認入帳前取消、已退回使用次數的時間
}
export declare interface AdminCouponDetail {
    grants: AdminCouponGrant[]
    redemptions: AdminCouponRedemption[]
}

// 站長發會員專屬券時可勾選的買家（從訂單紀錄整理，只給站長）
export declare interface CouponBuyer {
    userId: string
    email: string
    name: string
}
// 發放結果：找不到帳號的 Email 只回給站長
export declare interface CouponGrantResult {
    granted: number
    skipped: number //已經發過的
    notFoundEmails: string[] //找不到帳號或 Email 尚未驗證，沒有發放
    unavailableUsers: number //勾選的會員裡帳號已刪除或 Email 尚未驗證、沒有發放的人數
    detail: AdminCouponDetail
}

// 給買家看的券資訊（結帳、我的優惠券、前台宣傳共用的欄位）：不含站長名稱、使用次數與發放對象
export declare interface CouponSummary {
    id: number
    title: string
    description: string
    distribution: CouponDistribution
    ruleText: string //例如「折 NT$100」「打 9 折」「免運費」「送 50 模幣」（折抵上限列在 conditions）
    discountType: CouponDiscountType
    coinBonus: number //送的模幣（只送模幣的券是全部內容，一般券是另外加碼）
    conditions: string[] //例如「最多折 NT$200」「適用商品滿 NT$1,000」「限品牌：萬代」「每人限用 1 次」
    startsAt: string | null
    endsAt: string | null
}

// 結帳試算：這張券用在目前購物車折多少（code 只有買家自己輸入的優惠碼才帶回）
export declare interface CouponOption extends CouponSummary {
    code: string | null
    discount: number
    shares: { listingId: number, share: number }[] //折抵分攤到各商品的金額（免運為 0），結帳頁試算模幣回饋用
}
export declare interface CouponQuoteResponse {
    options: CouponOption[] //可用的券，折抵多到少
    unavailable: CouponUnavailable[] //買家持有或輸入、但目前不能用的券與原因
    codeError: string | null //輸入的優惠碼有問題時的原因
}
// 差多少消費才能用（湊單提示）：scopeAll 為 false 時只算適用範圍內的商品
export declare interface CouponSpendProgress {
    minSpend: number
    current: number
    shortfall: number
    scopeAll: boolean
}
export declare interface CouponUnavailable {
    title: string
    reason: string
    ruleText?: string //只差最低消費時才帶：券的折扣內容（例如「免運費」）
    progress?: CouponSpendProgress //只差最低消費時才帶
}

// 前台宣傳（公開優惠碼與自動套用活動）；minSpend、scopeAll 給未登入的購物車算湊單進度（條件文字本來就公開）
export declare interface PublicPromotion extends CouponSummary {
    code: string | null
    minSpend: number
    scopeAll: boolean
}

// 我的優惠券的一張券（會員專屬券或全站優惠），狀態依這位會員自己的使用紀錄
export declare interface MyCoupon extends CouponSummary {
    code: string | null //公開優惠碼（可複製）；會員專屬券與自動套用活動為 null
    usable: boolean
    statusText: string //例如「可使用」「已用完」「已過期」「尚未開始」
    remainingUses: number | null //null 代表不限次數
}

// 我的優惠券：會員專屬券與全站優惠（宣傳中的公開優惠碼、自動套用活動）分開回傳
export declare interface MyCouponsResponse {
    member: MyCoupon[]
    sitewide: MyCoupon[]
}

// 結帳送出的優惠券：code 只有優惠碼類型需要（server 會比對，避免直接帶 id 使用別人的優惠碼）
export declare interface CheckoutCoupon {
    id: number
    code: string | null
}
