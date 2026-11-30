import { describe, it, expect } from 'vitest'
import { BOT_MIN_FILL_MS, isLikelyBot } from '@/utils/botTrap'

describe('isLikelyBot', () => {
  it('should treat filled honeypot as bot', () => {
    expect(isLikelyBot({ honeypot: 'http://spam', startedAt: 0, now: 10_000 })).toBe(true)
  })

  it('should treat too-fast submit as bot', () => {
    expect(isLikelyBot({ honeypot: '', startedAt: 1000, now: 1000 + BOT_MIN_FILL_MS - 1 })).toBe(true)
  })

  it('should treat missing start time as bot', () => {
    expect(isLikelyBot({ honeypot: '', startedAt: null, now: 10_000 })).toBe(true)
  })

  it('should pass a normal human submit', () => {
    expect(isLikelyBot({ honeypot: '', startedAt: 1000, now: 1000 + BOT_MIN_FILL_MS })).toBe(false)
    expect(isLikelyBot({ honeypot: '   ', startedAt: 0, now: 60_000 })).toBe(false)
  })
})
