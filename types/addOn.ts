// 加購活動：購物車裡有活動商品時，加購品可用加購價購買；規則與計算在 utils/addOn.ts，說明見 docs/add-on.md

// 加購品：每件活動商品可用 price 加購 limitPerMain 件
export declare interface AddOnOfferItem {
    listingId: number
    price: number
    limitPerMain: number
}

// 給買家看的加購活動（公開 API、計價共用）：不含站長名稱；公開 API 只帶上架中的商品
export declare interface AddOnOffer {
    id: number
    title: string
    description: string
    startsAt: string | null
    endsAt: string | null //結束日隔天 00:00（不含）
    minMainAmount: number //活動商品（原價）小計至少多少元才能加購，0 為不限
    mainListingIds: number[]
    items: AddOnOfferItem[]
}

// 站長新增/編輯送出的內容
export declare interface AddOnPromotionInput {
    name: string
    title: string
    description: string
    isActive: boolean
    startsAt: string | null
    endsAt: string | null
    minMainAmount: number
    mainListingIds: number[]
    items: AddOnOfferItem[]
}

// 站長後台的加購活動：usedCount 為用過這個活動的訂單筆數（用過就不能刪除，只能停用）
export declare interface AdminAddOnPromotion extends AddOnOffer {
    name: string
    isActive: boolean
    usedCount: number
    createdAt: string
}
