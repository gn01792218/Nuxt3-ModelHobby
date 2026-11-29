// 購買資訊的日期欄位從前端收到的是字串，寫入 DB 前轉成 Date，空值存 null
export function normalizePurchaseInfoDates<T extends { purchase_date?: any, sellingDate?: any }>(purchaseInfo: T): T {
    return {
        ...purchaseInfo,
        purchase_date: purchaseInfo.purchase_date ? new Date(purchaseInfo.purchase_date) : null,
        sellingDate: purchaseInfo.sellingDate ? new Date(purchaseInfo.sellingDate) : null,
    }
}
