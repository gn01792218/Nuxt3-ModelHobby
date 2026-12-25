import { describe, expect, it } from 'vitest'
import { StorageBucket } from '~/types/storage'
import {
    createReferenceMatcher,
    findOrphanObjects,
    formatFileSize,
    fromTrashKey,
    isTrashExpired,
    parseR2CleanupItems,
    R2_CLEANUP_BATCH_LIMIT,
    resolveR2BucketName,
    toTrashKey,
    withTrashExpiry,
} from '~/utils/r2Cleanup'

const NOW = new Date('2026-12-20T12:00:00Z').getTime()
const DAY = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(NOW - days * DAY).toISOString()

describe('resolveR2BucketName', () => {
    it('只接受既有的 bucket（底線或連字號寫法）', () => {
        expect(resolveR2BucketName(StorageBucket.images)).toBe('images')
        expect(resolveR2BucketName('model_finish_info_images')).toBe('model-finish-info-images')
        expect(resolveR2BucketName('model-finish-info-images')).toBe('model-finish-info-images')
    })
    it('其他 bucket 或非字串回 null', () => {
        expect(resolveR2BucketName('other-bucket')).toBeNull()
        expect(resolveR2BucketName(undefined)).toBeNull()
        expect(resolveR2BucketName(['images'])).toBeNull()
    })
})

describe('createReferenceMatcher', () => {
    const isReferenced = createReferenceMatcher([
        'https://xxx.r2.cloudflarestorage.com/images/main_img_modelId_1_aaa.webp',
        null,
        '<p>說明<img src="https://pub-abc.r2.dev/model_description_img_modelId_2_bbb.webp" alt="圖"></p>',
        '檔名在句尾 shop_listing_img_modelId_3_ccc.webp.',
    ])

    it('圖片陣列存的完整網址、描述 HTML 內嵌圖、句尾的檔名都算被引用', () => {
        expect(isReferenced('main_img_modelId_1_aaa.webp')).toBe(true)
        expect(isReferenced('model_description_img_modelId_2_bbb.webp')).toBe(true)
        expect(isReferenced('shop_listing_img_modelId_3_ccc.webp')).toBe(true)
    })
    it('只比對完整檔名，部分相同不算引用', () => {
        expect(isReferenced('aaa.webp')).toBe(false)
        expect(isReferenced('main_img_modelId_1_aaa')).toBe(false)
        expect(isReferenced('main_img_modelId_1_aaa.webp.bak')).toBe(false)
    })
    it('含特殊字元的檔名改用全文包含比對', () => {
        const matcher = createReferenceMatcher(['https://pub-abc.r2.dev/%E5%9C%96 1.webp', 'old/圖 2.png'])
        expect(matcher('圖 2.png')).toBe(true)
        expect(matcher('圖 1.webp')).toBe(true)
        expect(matcher('圖 3.png')).toBe(false)
    })
})

describe('findOrphanObjects', () => {
    it('排除被引用、垃圾區的檔案，保護期內的只計數', () => {
        const objects = [
            { key: 'used.webp', size: 1, lastModified: daysAgo(10) },
            { key: 'old.webp', size: 2, lastModified: daysAgo(2) },
            { key: 'recent.webp', size: 3, lastModified: daysAgo(0.5) },
            { key: toTrashKey('trashed.webp'), size: 4, lastModified: daysAgo(40) },
        ]
        const { orphans, recentCount } = findOrphanObjects(objects, key => key === 'used.webp', NOW)
        expect(orphans.map(object => object.key)).toEqual(['old.webp'])
        expect(recentCount).toBe(1)
    })
    it('剛好滿 1 天算超過保護期', () => {
        const { orphans } = findOrphanObjects([{ key: 'a.webp', size: 1, lastModified: daysAgo(1) }], () => false, NOW)
        expect(orphans).toHaveLength(1)
    })
})

describe('垃圾區', () => {
    it('trash key 互轉', () => {
        expect(toTrashKey('a.webp')).toBe('trash/a.webp')
        expect(fromTrashKey('trash/a.webp')).toBe('a.webp')
    })
    it('移入滿 30 天才算到期', () => {
        expect(isTrashExpired(daysAgo(29.9), NOW)).toBe(false)
        expect(isTrashExpired(daysAgo(30), NOW)).toBe(true)
        expect(isTrashExpired('not-a-date', NOW)).toBe(false)
    })
})

describe('parseR2CleanupItems', () => {
    it('接受合法清單並統一 bucket 寫法', () => {
        const result = parseR2CleanupItems({ items: [{ bucket: 'model-finish-info-images', key: 'a.webp' }] }, { trash: false })
        expect(result).toEqual([{ bucket: StorageBucket.model_finish_info_images, key: 'a.webp' }])
    })
    it('拒絕空清單、超過上限、未知 bucket、重複、與 trash 設定不符的 key', () => {
        expect(parseR2CleanupItems({}, { trash: false })).toBeTypeOf('string')
        expect(parseR2CleanupItems({ items: [] }, { trash: false })).toBeTypeOf('string')
        const tooMany = Array.from({ length: R2_CLEANUP_BATCH_LIMIT + 1 }, (_, i) => ({ bucket: 'images', key: `${i}.webp` }))
        expect(parseR2CleanupItems({ items: tooMany }, { trash: false })).toBeTypeOf('string')
        expect(parseR2CleanupItems({ items: [{ bucket: 'secret', key: 'a.webp' }] }, { trash: false })).toBeTypeOf('string')
        expect(parseR2CleanupItems({ items: [{ bucket: 'images', key: 'a.webp' }, { bucket: 'images', key: 'a.webp' }] }, { trash: false })).toBeTypeOf('string')
        expect(parseR2CleanupItems({ items: [{ bucket: 'images', key: 'trash/a.webp' }] }, { trash: false })).toBeTypeOf('string')
        expect(parseR2CleanupItems({ items: [{ bucket: 'images', key: 'a.webp' }] }, { trash: true })).toBeTypeOf('string')
        expect(parseR2CleanupItems({ items: [{ bucket: 'images', key: 'trash/' }] }, { trash: true })).toBeTypeOf('string')
    })
})

describe('withTrashExpiry', () => {
    it('依讀取當下的時間重算是否滿 30 天，存檔後才到期的也算到期', () => {
        const file = { bucket: StorageBucket.images, key: 'trash/a.webp', size: 1, lastModified: daysAgo(29) }
        const snapshot = { orphans: [], trash: [file], recentCount: 2 }
        expect(withTrashExpiry(snapshot, NOW)).toEqual({ orphans: [], trash: [{ ...file, expired: false }], recentCount: 2 })
        expect(withTrashExpiry(snapshot, NOW + DAY).trash[0].expired).toBe(true)
    })
})

describe('formatFileSize', () => {
    it('依大小換單位', () => {
        expect(formatFileSize(500)).toBe('500 B')
        expect(formatFileSize(2048)).toBe('2.0 KB')
        expect(formatFileSize(3 * 1024 * 1024)).toBe('3.0 MB')
    })
})
