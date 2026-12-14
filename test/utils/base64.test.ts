import { describe, it, expect } from 'vitest'
import { base64ToBytes, bytesToBase64 } from '@/utils/base64'

describe('bytesToBase64 / base64ToBytes', () => {
  it('來回轉換後內容相同，含超過分段大小的檔案', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 256)
    const base64 = bytesToBase64(bytes.buffer)
    expect(base64).toBe(Buffer.from(bytes).toString('base64'))
    expect(base64ToBytes(base64)).toEqual(bytes)
  })

  it('空檔案轉成空字串', () => {
    expect(bytesToBase64(new Uint8Array())).toBe('')
    expect(base64ToBytes('')).toEqual(new Uint8Array())
  })

  it('不是合法 base64 時回傳 null', () => {
    expect(base64ToBytes('abc')).toBeNull()
    expect(base64ToBytes('ab$d')).toBeNull()
    expect(base64ToBytes('ab==cd==')).toBeNull()
  })
})
