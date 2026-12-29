// 登入後要跳回的站內路徑：只接受 "/" 開頭的相對路徑，擋掉 "//evil.com"、"/\evil.com"、完整網址與控制字元，避免被拿來做開放式重新導向
// 忘記密碼（寄重設信）與設定新密碼頁；設定新密碼頁的完整網址要加進 Supabase「Redirect URLs」允許清單
export const FORGOT_PASSWORD_PATH = '/forgotPassword'
export const RESET_PASSWORD_PATH = '/resetPassword'
const AUTH_PAGES = ['/login', '/signUp', FORGOT_PASSWORD_PATH, RESET_PASSWORD_PATH]

export function getSafeRedirectPath(raw: unknown, fallback = '/'): string {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string' || !value.startsWith('/')) return fallback
  if (value.startsWith('//') || value.includes('\\')) return fallback
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback
  //跳回登入/註冊頁沒有意義，也避免繞圈
  const path = value.split(/[?#]/)[0]
  if (AUTH_PAGES.some(page => path.toLowerCase() === page.toLowerCase())) return fallback
  return value
}

// Google 等第三方登入完成後要回到的站內路徑：要跳回其他頁面時先回登入頁（公開頁面）用網址上的授權碼換到登入狀態，再由登入頁跳過去
// 直接回站長/會員限定頁面的話，SSR 路由守衛還看不到登入狀態，會把連同授權碼的網址導回登入頁，永遠登不進去
export function getOAuthCallbackPath(redirect: unknown): string {
  const safePath = getSafeRedirectPath(redirect)
  return safePath === '/' ? '/' : `/login?redirect=${encodeURIComponent(safePath)}`
}

// 前往登入頁並帶上登入後要跳回的路徑；路徑不安全時不帶，登入後回首頁
export function getLoginRoute(redirect: unknown) {
  const safePath = getSafeRedirectPath(redirect, '')
  return { path: '/login', query: safePath ? { redirect: safePath } : {} }
}
