// Supabase 登入/註冊錯誤轉成給使用者看的中文說明：優先看錯誤代碼（code），舊版沒有代碼時比對英文訊息；認不得的一律回通用說明，不把英文原文顯示給使用者
type AuthErrorLike = { code?: string | null, status?: number | null, message?: string | null } | null | undefined

const CODE_MESSAGES: Record<string, string> = {
  invalid_credentials: '帳號或密碼錯誤，請再確認一次',
  email_not_confirmed: '這個 Email 還沒完成驗證，請先到信箱點擊驗證信中的連結再登入',
  user_already_exists: '這個 Email 已經註冊過了，請直接登入',
  email_exists: '這個 Email 已經註冊過了，請直接登入',
  weak_password: '密碼強度不足，請改用更長、更不容易被猜到的密碼',
  email_address_invalid: 'Email 格式不正確，請再確認一次',
  validation_failed: 'Email 或密碼格式不正確，請再確認一次',
  signup_disabled: '目前暫停開放註冊，請稍後再試',
  over_email_send_rate_limit: '寄信次數太頻繁，請稍等幾分鐘再試',
  over_request_rate_limit: '操作太頻繁，請稍等幾分鐘再試',
  user_banned: '這個帳號已被停用，如有疑問請聯絡賣家',
  same_password: '新密碼不能跟目前的密碼相同',
  otp_expired: '連結已失效或過期，請重新申請',
  session_not_found: '重設密碼的連結已失效，請重新申請',
}

const MESSAGE_PATTERNS: [RegExp, string][] = [
  [/invalid login credentials/i, CODE_MESSAGES.invalid_credentials],
  [/email not confirmed/i, CODE_MESSAGES.email_not_confirmed],
  [/already registered|already exists/i, CODE_MESSAGES.user_already_exists],
  [/rate limit|too many requests/i, CODE_MESSAGES.over_request_rate_limit],
  [/invalid.*email|email.*invalid/i, CODE_MESSAGES.email_address_invalid],
]

export const AUTH_ERROR_FALLBACK = '發生錯誤，請稍後再試'

export function getAuthErrorMessage(error: AuthErrorLike): string {
  if (!error) return AUTH_ERROR_FALLBACK
  //密碼太短：Supabase 的訊息帶有後台設定的最少字數，照實告訴使用者
  const minLength = /password should be at least (\d+)/i.exec(error.message ?? '')?.[1]
  if (minLength) return `密碼至少要 ${minLength} 個字元`
  if (error.code && CODE_MESSAGES[error.code]) return CODE_MESSAGES[error.code]
  const matched = MESSAGE_PATTERNS.find(([pattern]) => pattern.test(error.message ?? ''))
  if (matched) return matched[1]
  if (error.status === 429) return CODE_MESSAGES.over_request_rate_limit
  return AUTH_ERROR_FALLBACK
}
