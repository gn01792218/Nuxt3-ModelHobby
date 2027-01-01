import { describe, it, expect } from 'vitest'
import { hasFinishedGallery, hasFinishedDate, hasModelVideo, isShowcaseReady, getModelDisplayName, getModelInfoTags } from '@/utils/modelShowcase'
import { ModelType, type Model } from '~/types/model'
import { NO_SCALE } from "~/utils/modelOption"

describe('getModelInfoTags', () => {
  it('依品牌、比例、類型、題材產生標籤，並帶首頁篩選條件', () => {
    const tags = getModelInfoTags({ brand: "萌_Meng", scale: "1:72", type: ModelType.火炮, theme: "二戰" })
    expect(tags).toEqual([
      { label: '品牌', value: "萌_Meng", query: { brand: "萌_Meng" } },
      { label: '比例', value: "1:72", query: { scale: "1:72" } },
      { label: '類型', value: ModelType.火炮, query: { type: ModelType.火炮 } },
      { label: '題材', value: "二戰", query: { theme: "二戰" } },
    ])
  })
  it('沒填、無比例不顯示；首頁不提供篩選的類型只顯示不連結', () => {
    const tags = getModelInfoTags({ scale: NO_SCALE, type: ModelType.成品模型 } as Model)
    expect(tags).toEqual([{ label: '類型', value: ModelType.成品模型, query: undefined }])
  })
})

function buildModel(overrides: Partial<Model> = {}): Model {
  return { favoriteCount: 0, finish_infos: [], ...overrides } as Model
}

describe('modelShowcase', () => {
  describe('hasFinishedGallery', () => {
    it('should return true when the first finish info has gallery images', () => {
      const model = buildModel({ finish_infos: [{ gallery: ['a.jpg'] } as any] })
      expect(hasFinishedGallery(model)).toBe(true)
    })

    it('should return false when gallery is empty', () => {
      const model = buildModel({ finish_infos: [{ gallery: [] } as any] })
      expect(hasFinishedGallery(model)).toBe(false)
    })

    it('should return false when there are no finish_infos', () => {
      expect(hasFinishedGallery(buildModel())).toBe(false)
    })
  })

  describe('hasModelVideo', () => {
    it('should detect videos on the model or any finish info', () => {
      expect(hasModelVideo(buildModel({ videos: ['dQw4w9WgXcQ'] }))).toBe(true)
      expect(hasModelVideo(buildModel({ finish_infos: [{ videos: [] }, { videos: ['dQw4w9WgXcQ'] }] as any }))).toBe(true)
      expect(hasModelVideo(buildModel({ videos: [], finish_infos: [{ gallery: ['a.jpg'] }] as any }))).toBe(false)
    })
  })

  describe('hasFinishedDate', () => {
    it('should return true when the first finish info has a finished_date', () => {
      const model = buildModel({ finish_infos: [{ finished_date: new Date() } as any] })
      expect(hasFinishedDate(model)).toBe(true)
    })

    it('should return false when finished_date is missing', () => {
      const model = buildModel({ finish_infos: [{ gallery: ['a.jpg'] } as any] })
      expect(hasFinishedDate(model)).toBe(false)
    })

    it('should return false when there are no finish_infos', () => {
      expect(hasFinishedDate(buildModel())).toBe(false)
    })
  })

  describe('isShowcaseReady', () => {
    it('should return true when both gallery and finished_date exist', () => {
      const model = buildModel({ finish_infos: [{ gallery: ['a.jpg'], finished_date: new Date() } as any] })
      expect(isShowcaseReady(model)).toBe(true)
    })

    it('should return false when only gallery exists', () => {
      const model = buildModel({ finish_infos: [{ gallery: ['a.jpg'] } as any] })
      expect(isShowcaseReady(model)).toBe(false)
    })

    it('should return false when only finished_date exists', () => {
      const model = buildModel({ finish_infos: [{ finished_date: new Date() } as any] })
      expect(isShowcaseReady(model)).toBe(false)
    })
  })

  describe('getModelDisplayName', () => {
    it('should return display_name when it is set', () => {
      expect(getModelDisplayName(buildModel({ name_zh: '原名', display_name: '展示名' }))).toBe('展示名')
    })

    it('should fall back to name_zh when display_name is missing', () => {
      expect(getModelDisplayName(buildModel({ name_zh: '原名' }))).toBe('原名')
    })

    it('should fall back to name_zh when display_name is blank', () => {
      expect(getModelDisplayName(buildModel({ name_zh: '原名', display_name: '   ' }))).toBe('原名')
    })
  })
})
