import { describe, it, expect } from 'vitest'
import { matchesOwnerEmail } from '~/utils/ownerEmail'

describe('matchesOwnerEmail', () => {
    it('email 與站長 email 相同才是站長', () => {
        expect(matchesOwnerEmail('owner@example.com', 'owner@example.com')).toBe(true)
        expect(matchesOwnerEmail('other@example.com', 'owner@example.com')).toBe(false)
    })

    it('沒設定站長 email 或登入者沒有 email 時一律不是站長', () => {
        expect(matchesOwnerEmail('owner@example.com', '')).toBe(false)
        expect(matchesOwnerEmail('owner@example.com', undefined)).toBe(false)
        expect(matchesOwnerEmail(undefined, 'owner@example.com')).toBe(false)
        expect(matchesOwnerEmail('', '')).toBe(false)
        expect(matchesOwnerEmail(null, null)).toBe(false)
    })
})
