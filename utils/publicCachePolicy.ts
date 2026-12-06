// 哪些請求會影響公開資料、成功後要清掉公開快取（server/utils/publicCache.ts）
// 模型/完成資訊/尺寸/購買紀錄、商品與商店設定（影響售價與上架狀態）、收藏（影響收藏數）；新的寫入 API 放在這些路徑底下就會自動清除
const INVALIDATING_PATH_PREFIXES = ['/api/myModels', '/api/shop', '/api/favorites']
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function isPublicDataWrite(method: string, path: string): boolean {
  if (!WRITE_METHODS.has(method.toUpperCase())) return false
  const cleanPath = path.split('?')[0]
  return INVALIDATING_PATH_PREFIXES.some(prefix => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`))
}
