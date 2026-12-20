import { describe, it, expect } from 'vitest'
import { BUY_MESSAGE_MAX_LENGTH, EMPTY_CONTACT_INFO, isContactInfoConfigured, normalizeContactInfo, validateContactInfo } from '@/utils/shopContactInfo'

describe('shopContactInfo', () => {
  describe('normalizeContactInfo', () => {
    it('should trim strings, fill missing fields and drop unknown or non-string values', () => {
      const result = normalizeContactInfo({ lineId: '  seller ', phone: 912345678 as unknown as string, extra: 'x' } as any)
      expect(result).toEqual({ ...EMPTY_CONTACT_INFO, lineId: 'seller' })
    })

    it('should return empty info for null', () => {
      expect(normalizeContactInfo(null)).toEqual(EMPTY_CONTACT_INFO)
    })

    it('should normalize line breaks in buy message', () => {
      expect(normalizeContactInfo({ buyMessage: ' 您好\r\n想購買\r' }).buyMessage).toBe('您好\n想購買')
    })
  })

  describe('isContactInfoConfigured', () => {
    it('should be true when any contact is filled', () => {
      expect(isContactInfoConfigured({ ...EMPTY_CONTACT_INFO, email: 'a@b.co' })).toBe(true)
      expect(isContactInfoConfigured({ ...EMPTY_CONTACT_INFO, lineId: '   ' })).toBe(false)
      expect(isContactInfoConfigured(null)).toBe(false)
    })

    it('should not count buy message as a contact method', () => {
      expect(isContactInfoConfigured({ ...EMPTY_CONTACT_INFO, buyMessage: '您好' })).toBe(false)
    })
  })

  describe('validateContactInfo', () => {
    it('should accept valid info and all-empty info (clear setting)', () => {
      expect(validateContactInfo({ lineId: 'seller', email: 'a@b.co', phone: '+886 912-345-678', buyMessage: '您好' })).toBeNull()
      expect(validateContactInfo(EMPTY_CONTACT_INFO)).toBeNull()
    })

    it('should reject too long buy message', () => {
      expect(validateContactInfo({ ...EMPTY_CONTACT_INFO, buyMessage: 'a'.repeat(BUY_MESSAGE_MAX_LENGTH + 1) })).toMatch('訊息')
      expect(validateContactInfo({ ...EMPTY_CONTACT_INFO, buyMessage: 'a'.repeat(BUY_MESSAGE_MAX_LENGTH) })).toBeNull()
    })

    it('should reject invalid email and phone', () => {
      expect(validateContactInfo({ ...EMPTY_CONTACT_INFO, email: 'not-an-email' })).toMatch('Email')
      expect(validateContactInfo({ ...EMPTY_CONTACT_INFO, phone: '09ab' })).toMatch('電話')
    })
  })
})
