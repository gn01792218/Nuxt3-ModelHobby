import { describe, it, expect } from 'vitest'
import { WatermarkMode, WatermarkPosition } from '@/types/watermark'
import {
  computeWatermarkLayout,
  DEFAULT_WATERMARK_SETTING,
  getR2FileName,
  getR2ObjectKey,
  isSafeR2ObjectKey,
  getWatermarkFileNameTitle,
  isWatermarkedImage,
  isWatermarkReady,
  normalizeWatermarkSetting,
  validateWatermarkSetting,
  WATERMARK_TEXT_MAX_LENGTH,
} from '@/utils/watermark'

describe('watermark', () => {
  describe('normalizeWatermarkSetting', () => {
    it('should fall back to defaults for null and invalid values', () => {
      expect(normalizeWatermarkSetting(null)).toEqual(DEFAULT_WATERMARK_SETTING)
      const result = normalizeWatermarkSetting({ mode: 'video', textColor: 'red', fontFamily: 'Comic Sans', position: 'middle', tile: 'yes', scale: 'abc' } as any)
      expect(result).toEqual(DEFAULT_WATERMARK_SETTING)
    })

    it('should clamp and round numbers into range', () => {
      const result = normalizeWatermarkSetting({ scale: 500, opacity: 1, rotation: -270.4, margin: 3.6, tileGap: -10 })
      expect(result).toMatchObject({ scale: 100, opacity: 5, rotation: -180, margin: 4, tileGap: 0 })
    })

    it('should collapse whitespace in text and lowercase color', () => {
      const result = normalizeWatermarkSetting({ text: '  ©  模型\n小屋 ', textColor: '#FFAA00' })
      expect(result.text).toBe('© 模型 小屋')
      expect(result.textColor).toBe('#ffaa00')
    })
  })

  describe('validateWatermarkSetting', () => {
    it('should reject too long text', () => {
      const setting = { ...DEFAULT_WATERMARK_SETTING, text: 'a'.repeat(WATERMARK_TEXT_MAX_LENGTH + 1) }
      expect(validateWatermarkSetting(setting)).not.toBeNull()
    })

    it('should reject logo url that is not https or has unsafe file name', () => {
      expect(validateWatermarkSetting({ ...DEFAULT_WATERMARK_SETTING, logoUrl: 'http://x.com/a.webp' })).not.toBeNull()
      expect(validateWatermarkSetting({ ...DEFAULT_WATERMARK_SETTING, logoUrl: 'https://x.com/a b.webp' })).not.toBeNull()
      expect(validateWatermarkSetting({ ...DEFAULT_WATERMARK_SETTING, logoUrl: 'https://x.com/images/watermark_logo_1.webp' })).toBeNull()
    })

    it('should allow empty content', () => {
      expect(validateWatermarkSetting(DEFAULT_WATERMARK_SETTING)).toBeNull()
    })
  })

  describe('isWatermarkReady', () => {
    it('should need text in text mode and logo in logo mode', () => {
      expect(isWatermarkReady(DEFAULT_WATERMARK_SETTING)).toBe(false)
      expect(isWatermarkReady({ ...DEFAULT_WATERMARK_SETTING, text: '©' })).toBe(true)
      expect(isWatermarkReady({ ...DEFAULT_WATERMARK_SETTING, mode: WatermarkMode.Logo, text: '©' })).toBe(false)
      expect(isWatermarkReady({ ...DEFAULT_WATERMARK_SETTING, mode: WatermarkMode.Logo, logoUrl: 'https://x/a.webp' })).toBe(true)
      expect(isWatermarkReady(null)).toBe(false)
    })
  })

  describe('file name helpers', () => {
    it('should mark watermarked file names and detect them', () => {
      const title = getWatermarkFileNameTitle('model_gallery_img', true)
      expect(title).toBe('model_gallery_img_wm')
      expect(getWatermarkFileNameTitle('model_gallery_img', false)).toBe('model_gallery_img')
      expect(isWatermarkedImage(`https://r2/model-finish-info-images/${title}_modelId_3_abc.webp`)).toBe(true)
      expect(isWatermarkedImage('https://r2/model-finish-info-images/model_gallery_img_modelId_3_abc.webp')).toBe(false)
    })

    it('should accept single-level object keys with any printable characters', () => {
      expect(getR2ObjectKey('https://r2/bucket/舊 圖 (1).webp')).toBe('舊 圖 (1).webp')
      expect(getR2ObjectKey('https://r2/bucket/a.webp?x=1')).toBe('a.webp')
      expect(getR2ObjectKey('https://r2/bucket/..')).toBeNull()
      expect(getR2ObjectKey('')).toBeNull()
      expect(isSafeR2ObjectKey('trash/a.webp')).toBe(false)
      expect(isSafeR2ObjectKey('a\\b.webp')).toBe(false)
      expect(isSafeR2ObjectKey('a\nb.webp')).toBe(false)
      expect(isSafeR2ObjectKey('a'.repeat(301))).toBe(false)
    })

    it('should extract safe file name only', () => {
      expect(getR2FileName('https://r2/bucket/a_b-1.webp?x=1')).toBe('a_b-1.webp')
      expect(getR2FileName('https://r2/bucket/../%2e')).toBeNull()
      expect(getR2FileName('')).toBeNull()
    })
  })

  describe('computeWatermarkLayout', () => {
    const base = { imageWidth: 1000, imageHeight: 500, markWidth: 200, markHeight: 50, setting: { ...DEFAULT_WATERMARK_SETTING, scale: 20, margin: 4, rotation: 0 } }

    it('should size by image width and keep mark ratio', () => {
      const layout = computeWatermarkLayout({ ...base, position: WatermarkPosition.Center })
      expect(layout.width).toBe(200)
      expect(layout.height).toBe(50)
      expect(layout.centers).toEqual([{ x: 500, y: 250 }])
    })

    it('should keep margin from edges based on shorter side', () => {
      // margin = 500 * 4% = 20
      expect(computeWatermarkLayout({ ...base, position: WatermarkPosition.BottomRight }).centers).toEqual([{ x: 1000 - 20 - 100, y: 500 - 20 - 25 }])
      expect(computeWatermarkLayout({ ...base, position: WatermarkPosition.TopLeft }).centers).toEqual([{ x: 20 + 100, y: 20 + 25 }])
      expect(computeWatermarkLayout({ ...base, position: WatermarkPosition.Left }).centers).toEqual([{ x: 120, y: 250 }])
    })

    it('should use rotated bounding box to stay inside the image', () => {
      const layout = computeWatermarkLayout({ ...base, setting: { ...base.setting, rotation: 90 }, position: WatermarkPosition.TopRight })
      // 轉 90 度後外框寬 50、高 200
      expect(layout.centers[0].x).toBeCloseTo(1000 - 20 - 25)
      expect(layout.centers[0].y).toBeCloseTo(20 + 100)
    })

    it('should be proportional so thumbnails match full size', () => {
      const full = computeWatermarkLayout({ ...base, position: WatermarkPosition.BottomLeft })
      const thumb = computeWatermarkLayout({ ...base, imageWidth: 100, imageHeight: 50, position: WatermarkPosition.BottomLeft })
      expect(thumb.width).toBeCloseTo(full.width / 10)
      expect(thumb.centers[0].x).toBeCloseTo(full.centers[0].x / 10)
      expect(thumb.centers[0].y).toBeCloseTo(full.centers[0].y / 10)
    })

    it('should cover the whole image when tiled', () => {
      const layout = computeWatermarkLayout({ ...base, setting: { ...base.setting, tile: true, tileGap: 50 }, position: WatermarkPosition.Center })
      expect(layout.centers.length).toBeGreaterThan(10)
      expect(Math.min(...layout.centers.map(c => c.x))).toBeLessThanOrEqual(0)
      expect(Math.max(...layout.centers.map(c => c.x))).toBeGreaterThanOrEqual(1000)
      expect(Math.min(...layout.centers.map(c => c.y))).toBeLessThanOrEqual(0)
      expect(Math.max(...layout.centers.map(c => c.y))).toBeGreaterThanOrEqual(500)
    })

    it('should still cover a tall image when tiles would exceed the cap', () => {
      const layout = computeWatermarkLayout({ imageWidth: 1080, imageHeight: 1920, markWidth: 300, markHeight: 100, setting: { ...base.setting, scale: 5, tileGap: 0, tile: true }, position: WatermarkPosition.Center })
      expect(layout.centers.length).toBeLessThanOrEqual(2000)
      expect(Math.max(...layout.centers.map(c => c.y))).toBeGreaterThanOrEqual(1920)
      expect(Math.max(...layout.centers.map(c => c.x))).toBeGreaterThanOrEqual(1080)
    })

    it('should return nothing for empty sizes', () => {
      expect(computeWatermarkLayout({ ...base, markWidth: 0, position: WatermarkPosition.Center }).centers).toEqual([])
    })
  })
})
