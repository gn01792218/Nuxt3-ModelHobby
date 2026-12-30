import { describe, it, expect } from 'vitest'
import { isUuid } from '@/utils/uuid'

describe('isUuid', () => {
  it('should accept uuid strings in any case', () => {
    expect(isUuid('0f8fad5b-d9cb-469f-a165-70867728950e')).toBe(true)
    expect(isUuid('0F8FAD5B-D9CB-469F-A165-70867728950E')).toBe(true)
  })

  it('should reject other values', () => {
    expect(isUuid('0f8fad5b-d9cb-469f-a165-70867728950')).toBe(false)
    expect(isUuid("0f8fad5b-d9cb-469f-a165-70867728950e' OR 1=1")).toBe(false)
    expect(isUuid(123)).toBe(false)
    expect(isUuid(undefined)).toBe(false)
  })
})
