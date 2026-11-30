import { describe, it, expect } from 'vitest'
import { EMPTY_CONTACT_INFO, isContactInfoConfigured, normalizeContactInfo, validateContactInfo } from '@/utils/shopContactInfo'

describe('shopContactInfo', () => {
  describe('normalizeContactInfo', () => {
    it('should trim strings, fill missing fields and drop unknown or non-string values', () => {
      const result = normalizeContactInfo({ lineId: '  seller ', phone: 912345678 as unknown as string, extra: 'x' } as any)
      expect(result).toEqual({ ...EMPTY_CONTACT_INFO, lineId: 'seller' })
    })

    it('should return empty info for null', () => {
      expect(normalizeContactInfo(null)).toEqual(EMPTY_CONTACT_INFO)
    })
  })

  describe('isContactInfoConfigured', () => {
    it('should be true when any contact is filled', () => {
      expect(isContactInfoConfigured({ ...EMPTY_CONTACT_INFO, email: 'a@b.co' })).toBe(true)
      expect(isContactInfoConfigured({ ...EMPTY_CONTACT_INFO, lineId: '   ' })).toBe(false)
      expect(isContactInfoConfigured(null)).toBe(false)
    })
  })

  describe('validateContactInfo', () => {
    it('should accept valid info and all-empty info (clear setting)', () => {
      expect(validateContactInfo({ lineId: 'seller', email: 'a@b.co', phone: '+886 912-345-678' })).toBeNull()
      expect(validateContactInfo(EMPTY_CONTACT_INFO)).toBeNull()
    })

    it('should reject invalid email and phone', () => {
      expect(validateContactInfo({ ...EMPTY_CONTACT_INFO, email: 'not-an-email' })).toMatch('Email')
      expect(validateContactInfo({ ...EMPTY_CONTACT_INFO, phone: '09ab' })).toMatch('電話')
    })
  })
})
