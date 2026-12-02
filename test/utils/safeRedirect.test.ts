import { describe, it, expect } from 'vitest'
import { getSafeRedirectPath, getLoginRoute } from '@/utils/safeRedirect'

describe('getSafeRedirectPath', () => {
  it('should keep same-site relative paths with query and hash', () => {
    expect(getSafeRedirectPath('/shop/12')).toBe('/shop/12')
    expect(getSafeRedirectPath('/Gallery/3?tab=1#finish-5')).toBe('/Gallery/3?tab=1#finish-5')
  })

  it('should use the first value when the query is an array', () => {
    expect(getSafeRedirectPath(['/shop/1', '/shop/2'])).toBe('/shop/1')
  })

  it('should fall back for external or malformed targets', () => {
    expect(getSafeRedirectPath('https://evil.com')).toBe('/')
    expect(getSafeRedirectPath('//evil.com')).toBe('/')
    expect(getSafeRedirectPath('/\\evil.com')).toBe('/')
    expect(getSafeRedirectPath('javascript:alert(1)')).toBe('/')
    expect(getSafeRedirectPath('/shop\n/1')).toBe('/')
    expect(getSafeRedirectPath('shop/1')).toBe('/')
    expect(getSafeRedirectPath(undefined)).toBe('/')
    expect(getSafeRedirectPath(null)).toBe('/')
    expect(getSafeRedirectPath(123)).toBe('/')
  })

  it('should not redirect back to auth pages', () => {
    expect(getSafeRedirectPath('/login')).toBe('/')
    expect(getSafeRedirectPath('/signup?redirect=/shop/1')).toBe('/')
  })

  it('should use the given fallback', () => {
    expect(getSafeRedirectPath('//evil.com', '/shop')).toBe('/shop')
  })
})

describe('getLoginRoute', () => {
  it('should carry a safe redirect path', () => {
    expect(getLoginRoute('/shop/12')).toEqual({ path: '/login', query: { redirect: '/shop/12' } })
  })

  it('should drop unsafe redirect paths', () => {
    expect(getLoginRoute('//evil.com')).toEqual({ path: '/login', query: {} })
    expect(getLoginRoute(undefined)).toEqual({ path: '/login', query: {} })
  })
})
