import { describe, expect, it } from 'vitest'
import { AUTH_ERROR_FALLBACK, getAuthErrorMessage } from '~/utils/authError'

describe('getAuthErrorMessage', () => {
  it('依錯誤代碼轉成中文', () => {
    expect(getAuthErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('帳號或密碼錯誤，請再確認一次')
    expect(getAuthErrorMessage({ code: 'email_not_confirmed' })).toContain('驗證')
  })

  it('沒有代碼時比對英文訊息', () => {
    expect(getAuthErrorMessage({ message: 'Invalid login credentials' })).toBe('帳號或密碼錯誤，請再確認一次')
    expect(getAuthErrorMessage({ message: 'User already registered' })).toContain('已經註冊')
  })

  it('密碼太短時帶出後台設定的最少字數', () => {
    expect(getAuthErrorMessage({ code: 'weak_password', message: 'Password should be at least 8 characters.' })).toBe('密碼至少要 8 個字元')
  })

  it('429 視為操作太頻繁', () => {
    expect(getAuthErrorMessage({ status: 429, message: 'whatever' })).toContain('太頻繁')
  })

  it('認不得的錯誤不顯示英文原文', () => {
    expect(getAuthErrorMessage({ code: 'unexpected_failure', message: 'Database error saving new user' })).toBe(AUTH_ERROR_FALLBACK)
    expect(getAuthErrorMessage(null)).toBe(AUTH_ERROR_FALLBACK)
  })
})
