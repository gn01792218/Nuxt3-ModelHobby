import { describe, it, expect } from 'vitest'
import { MAX_VIDEOS, getYouTubeEmbedUrl, isYouTubeVideoId, parseYouTubeVideoId, toYouTubeVideoIds } from '@/utils/youtube'

const ID = 'dQw4w9WgXcQ'

describe('parseYouTubeVideoId', () => {
  it('should accept common YouTube URL formats and bare ids', () => {
    expect(parseYouTubeVideoId(ID)).toBe(ID)
    expect(parseYouTubeVideoId(`  https://www.youtube.com/watch?v=${ID}&t=30s  `)).toBe(ID)
    expect(parseYouTubeVideoId(`https://m.youtube.com/watch?v=${ID}`)).toBe(ID)
    expect(parseYouTubeVideoId(`https://youtu.be/${ID}?si=abc`)).toBe(ID)
    expect(parseYouTubeVideoId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID)
    expect(parseYouTubeVideoId(`https://www.youtube.com/embed/${ID}`)).toBe(ID)
    expect(parseYouTubeVideoId(`https://www.youtube.com/live/${ID}`)).toBe(ID)
    expect(parseYouTubeVideoId(`youtube.com/watch?v=${ID}`)).toBe(ID)
  })

  it('should reject non-YouTube hosts, other schemes and malformed ids', () => {
    expect(parseYouTubeVideoId(`https://evil.com/watch?v=${ID}`)).toBeNull()
    expect(parseYouTubeVideoId(`https://youtube.com.evil.com/watch?v=${ID}`)).toBeNull()
    expect(parseYouTubeVideoId(`javascript:alert(1)//youtube.com/watch?v=${ID}`)).toBeNull()
    expect(parseYouTubeVideoId(`<iframe src="https://www.youtube.com/embed/${ID}"></iframe>`)).toBeNull()
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=short')).toBeNull()
    expect(parseYouTubeVideoId('https://www.youtube.com/@channel')).toBeNull()
    expect(parseYouTubeVideoId('')).toBeNull()
  })
})

describe('toYouTubeVideoIds', () => {
  it('should keep only valid unique ids up to the limit', () => {
    expect(toYouTubeVideoIds([ID, ID, 'bad', 123, `https://youtu.be/${ID}`])).toEqual([ID])
    const many = Array.from({ length: MAX_VIDEOS + 3 }, (_, i) => `abcdefghi${String(i).padStart(2, '0')}`)
    expect(toYouTubeVideoIds(many)).toHaveLength(MAX_VIDEOS)
    expect(toYouTubeVideoIds('not array')).toEqual([])
    expect(toYouTubeVideoIds(undefined)).toEqual([])
  })
})

describe('isYouTubeVideoId / getYouTubeEmbedUrl', () => {
  it('should build privacy-enhanced embed url', () => {
    expect(isYouTubeVideoId(ID)).toBe(true)
    expect(getYouTubeEmbedUrl(ID)).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/)
  })
})
