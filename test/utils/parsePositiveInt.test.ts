import { describe, it, expect } from 'vitest'
import { parsePositiveInt } from '@/utils/parsePositiveInt'

describe('parsePositiveInt', () => {
  it('should parse positive integers from numbers and digit strings', () => {
    expect(parsePositiveInt(5)).toBe(5)
    expect(parsePositiveInt('12')).toBe(12)
    expect(parsePositiveInt(' 7 ')).toBe(7)
  })

  it('should return null for invalid values', () => {
    expect(parsePositiveInt('abc')).toBeNull()
    expect(parsePositiveInt('1.5')).toBeNull()
    expect(parsePositiveInt('-3')).toBeNull()
    expect(parsePositiveInt('1e3')).toBeNull()
    expect(parsePositiveInt('')).toBeNull()
    expect(parsePositiveInt(0)).toBeNull()
    expect(parsePositiveInt(2.5)).toBeNull()
    expect(parsePositiveInt(undefined)).toBeNull()
    expect(parsePositiveInt(['1'])).toBeNull()
    expect(parsePositiveInt('99999999999999999999')).toBeNull()
  })
})
