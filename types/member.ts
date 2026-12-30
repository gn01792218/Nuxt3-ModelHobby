import type { OrderStatus } from './order'

// 會員自己的暱稱與簡介（會員資料頁）
export declare interface MemberProfileInput {
    name: string //空字串代表沒設定，顯示登入帳號的名稱
    bio: string
}

// 站長會員管理：清單的一列（Email 等個資只回給站長）
export declare interface AdminMember {
    userId: string
    email: string
    emailVerified: boolean //Email 已驗證；未驗證的帳號不能發券（通知信可能寄到不屬於本人的信箱）
    nickname: string //會員自己設定的暱稱，沒設定為空字串
    accountName: string //登入帳號帶的名稱（例如 Google 名稱），沒有為空字串
    createdAt: string
    lastSignInAt: string | null
    paidOrderCount: number //已確認入帳的訂單數（PAID_ORDER_STATUSES）
    paidTotal: number //已確認入帳訂單的實付總額
    lastOrderAt: string | null //最近一次下單（不分狀態）
    couponHeld: number //拿到的會員專屬券張數
    couponUsed: number //用券次數，含優惠碼與自動套用等所有券（不含確認入帳前取消而退回的）
    favoriteCount: number
}

export declare interface AdminMemberOrder {
    orderNo: string
    status: OrderStatus
    total: number
    createdAt: string
}
export declare interface AdminMemberCoupon {
    couponId: number
    name: string //站長辨識用的名稱
    title: string //買家看到的名稱
    grantedAt: string
    usedCount: number
}
export declare interface AdminMemberRedemption {
    id: number
    couponTitle: string
    orderNo: string
    discount: number
    createdAt: string
}
export declare interface AdminMemberFavorite {
    id: number
    name_zh: string
    display_name: string | null
    main_img: string | null
    finish_infos: { gallery: string[] }[]
}

// 站長會員管理：單一會員的詳細資料
export declare interface AdminMemberDetail extends AdminMember {
    bio: string
    orders: AdminMemberOrder[]
    coupons: AdminMemberCoupon[]
    redemptions: AdminMemberRedemption[]
    favorites: AdminMemberFavorite[]
}
