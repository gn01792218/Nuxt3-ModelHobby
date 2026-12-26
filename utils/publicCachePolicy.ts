// 哪些請求會影響公開資料、成功後要清掉公開快取（server/utils/publicCache.ts）
// 模型/完成資訊/尺寸/購買紀錄、商品與商店設定（影響售價與上架狀態）、收藏（影響收藏數）、模型選項（篩選清單，改名也會改到模型）；新的寫入 API 放在這些路徑底下就會自動清除
const INVALIDATING_PATH_PREFIXES = ['/api/myModels', '/api/shop', '/api/favorites', '/api/model-options']
// 上述路徑底下確定與公開資料無關的寫入（只有站長自己用的檔案與設定、結帳的優惠試算），不清快取；訂單（/api/shop/orders、/api/shop/admin/orders）會改到商品保留數量，要清
// 優惠券管理（/api/shop/coupons）會改到前台宣傳的活動，要清
const NON_PUBLIC_PATH_PREFIXES = ['/api/shop/shopee-export-template', '/api/shop/payment-accounts', '/api/shop/coupon-quote']
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`)
}

export function isPublicDataWrite(method: string, path: string): boolean {
  if (!WRITE_METHODS.has(method.toUpperCase())) return false
  const cleanPath = path.split('?')[0]
  if (NON_PUBLIC_PATH_PREFIXES.some(prefix => matchesPrefix(cleanPath, prefix))) return false
  return INVALIDATING_PATH_PREFIXES.some(prefix => matchesPrefix(cleanPath, prefix))
}
