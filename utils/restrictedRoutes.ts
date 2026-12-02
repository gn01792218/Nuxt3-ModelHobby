// 限定頁面的判斷：全域路由守衛（擋未授權進入）與登出（決定留在原頁或回首頁）共用，避免兩邊規則不一致
// 站長限定：我的模型後台（含上架管理）
export function isOwnerOnlyPath(path: string): boolean {
  return path.includes('MyModel')
}

// 會員限定：需要登入才能看的頁面
export function isMemberOnlyPath(path: string): boolean {
  return path.includes('WishList')
}

// 登出後不能留在原頁的頁面
export function isRestrictedPath(path: string): boolean {
  return isOwnerOnlyPath(path) || isMemberOnlyPath(path)
}
