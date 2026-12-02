// 登入後要跳回的站內路徑：只接受 "/" 開頭的相對路徑，擋掉 "//evil.com"、"/\evil.com"、完整網址與控制字元，避免被拿來做開放式重新導向
const AUTH_PAGES = ['/login', '/signUp']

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

// 前往登入頁並帶上登入後要跳回的路徑；路徑不安全時不帶，登入後回首頁
export function getLoginRoute(redirect: unknown) {
  const safePath = getSafeRedirectPath(redirect, '')
  return { path: '/login', query: safePath ? { redirect: safePath } : {} }
}
