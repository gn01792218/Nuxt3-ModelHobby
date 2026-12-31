// 限定頁面的判斷：全域路由守衛（擋未授權進入）與登出（決定留在原頁或回首頁）共用，避免兩邊規則不一致
// 比對一律不分大小寫：路由本身不分大小寫（/user/mymodel 也會進到同一頁），分大小寫會被小寫網址繞過
// 站長限定：我的模型後台（含賣場管理）
export function isOwnerOnlyPath(path: string): boolean {
  return path.toLowerCase().includes('mymodel')
}

// 會員限定：需要登入才能看的頁面（我的收藏、我的訂單、我的優惠券、我的禮物、會員資料、結帳、訂單明細）
const MEMBER_ONLY_PREFIXES = ['/shop/checkout', '/shop/order/', '/user/orders', '/user/coupons', '/user/gifts', '/user/profile']
export function isMemberOnlyPath(path: string): boolean {
  const lower = path.toLowerCase()
  return lower.includes('wishlist') || MEMBER_ONLY_PREFIXES.some(prefix => lower === prefix || lower.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`))
}

// 登出後不能留在原頁的頁面
export function isRestrictedPath(path: string): boolean {
  return isOwnerOnlyPath(path) || isMemberOnlyPath(path)
}
