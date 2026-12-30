const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// 是否為 UUID 字串（會員 id 等）；路由參數或 body 帶進來的 id 先檢查再丟給資料庫，避免轉型錯誤變成 500
export function isUuid(value: unknown): value is string {
    return typeof value === 'string' && UUID_PATTERN.test(value)
}
