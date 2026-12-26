import { describe, it, expect } from 'vitest'
import { createRateLimiter, createDistinctRateLimiter } from '@/utils/rateLimit'

describe('createRateLimiter', () => {
  it('should allow up to limit hits within window and block the next one', () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 1000 })
    expect(limiter.hit('u1', 0).allowed).toBe(true)
    expect(limiter.hit('u1', 100).allowed).toBe(true)
    expect(limiter.hit('u1', 200).allowed).toBe(true)
    const blocked = limiter.hit('u1', 300)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterMs).toBe(700)
  })

  it('should allow again after the oldest hit leaves the window', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 })
    limiter.hit('u1', 0)
    limiter.hit('u1', 500)
    expect(limiter.hit('u1', 999).allowed).toBe(false)
    expect(limiter.hit('u1', 1001).allowed).toBe(true)
  })

  it('should count keys separately and not count blocked hits', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 })
    expect(limiter.hit('u1', 0).allowed).toBe(true)
    expect(limiter.hit('u2', 0).allowed).toBe(true)
    expect(limiter.hit('u1', 500).allowed).toBe(false)
    expect(limiter.hit('u1', 1001).allowed).toBe(true)
  })
})

describe('createDistinctRateLimiter', () => {
  it('只計不同的值，重複送出已試過的值不計次', () => {
    const limiter = createDistinctRateLimiter({ limit: 2, windowMs: 1000 })
    expect(limiter.hit('u1', 'A', 0).allowed).toBe(true)
    expect(limiter.hit('u1', 'A', 100).allowed).toBe(true)
    expect(limiter.hit('u1', 'B', 200).allowed).toBe(true)
    expect(limiter.hit('u1', 'A', 300).allowed).toBe(true)
    const blocked = limiter.hit('u1', 'C', 400)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterMs).toBe(600)
    expect(limiter.hit('u2', 'C', 400).allowed).toBe(true)
  })
  it('視窗過後可以再試新的值', () => {
    const limiter = createDistinctRateLimiter({ limit: 1, windowMs: 1000 })
    expect(limiter.hit('u1', 'A', 0).allowed).toBe(true)
    expect(limiter.hit('u1', 'B', 500).allowed).toBe(false)
    expect(limiter.hit('u1', 'B', 1001).allowed).toBe(true)
  })
})
