import { describe, expect, it } from 'vitest'
import { StorageBucket } from '~/types/storage'
import { toR2ImagePublicUrl, toR2ObjectPublicUrl, toStoredImagePublicUrl, toSupabaseImagePublicUrl } from '~/utils/imagePublicUrl'

const SUPABASE = 'https://abc.supabase.co'
const IMAGES_BASE = 'https://pub-ea4ffee135904113a125e470f4010841.r2.dev'
const FINISH_BASE = 'https://pub-73b4c2d30374470b97f76a027badce36.r2.dev'
const R2_UPLOAD = 'https://xxx.r2.cloudflarestorage.com/images/model_1_abc.webp'

describe('toR2ImagePublicUrl', () => {
  it('只取檔名接上 bucket 的公開網域', () => {
    expect(toR2ImagePublicUrl(StorageBucket.images, R2_UPLOAD)).toBe(`${IMAGES_BASE}/model_1_abc.webp`)
    expect(toR2ImagePublicUrl(StorageBucket.model_finish_info_images, R2_UPLOAD)).toBe(`${FINISH_BASE}/model_1_abc.webp`)
  })
})

describe('toR2ObjectPublicUrl', () => {
  it('保留完整路徑並逐段編碼', () => {
    expect(toR2ObjectPublicUrl(StorageBucket.images, 'trash/a b.webp')).toBe(`${IMAGES_BASE}/trash/a%20b.webp`)
  })
})

describe('toSupabaseImagePublicUrl', () => {
  it('舊版 Supabase 路徑帶 bucket 與快取版本', () => {
    expect(toSupabaseImagePublicUrl(SUPABASE, StorageBucket.images, 'public/a.jpg'))
      .toBe(`${SUPABASE}/storage/v1/object/public/images/public/a.jpg?version=1`)
    expect(toSupabaseImagePublicUrl(SUPABASE, StorageBucket.model_finish_info_images, 'public/a.jpg'))
      .toBe(`${SUPABASE}/storage/v1/object/public/model_finish_info_images/public/a.jpg?version=1`)
  })
})

describe('toStoredImagePublicUrl', () => {
  it('含 cloudflare 走 R2，其他走舊版 Supabase，空值回空字串', () => {
    expect(toStoredImagePublicUrl(StorageBucket.images, R2_UPLOAD, SUPABASE)).toBe(`${IMAGES_BASE}/model_1_abc.webp`)
    expect(toStoredImagePublicUrl(StorageBucket.images, 'public/a.jpg', SUPABASE)).toBe(`${SUPABASE}/storage/v1/object/public/images/public/a.jpg?version=1`)
    expect(toStoredImagePublicUrl(StorageBucket.images, '', SUPABASE)).toBe('')
  })
})
