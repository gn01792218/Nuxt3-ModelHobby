// 公開 API 的購買紀錄只帶前台需要的欄位（狀態、件數），進價、賣出價、購買商家/平台、日期一律不外流
export const publicPurchaseInfoSelect = {
    id: true,
    modelId: true,
    status: true,
    amount: true,
} as const

// 模型列表的關聯資料：公開版（任何訪客、SSR 會寫進頁面原始碼）與站長版（完整購買紀錄）
export const publicModelInclude = {
    size: true,
    finish_infos: true,
    purchase_infos: { select: publicPurchaseInfoSelect },
    favorites: { select: { userId: true } },
} as const

export const ownerModelInclude = {
    size: true,
    finish_infos: true,
    purchase_infos: true,
    favorites: { select: { userId: true } },
} as const
