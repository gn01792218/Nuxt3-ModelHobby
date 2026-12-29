import { randomBytes } from 'node:crypto'
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import sharp from 'sharp'
import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData } from '@/server/utils/publicCache'
import { s3 } from '@/server/utils/S3'
import { StorageBucket } from '~/types/storage'
import { resolveR2BucketName } from '~/utils/r2Cleanup'
import {
    getReplacedSiteImageUrls,
    getSiteImageFilePrefix,
    mailBrand,
    SITE_IMAGE_FILE_PREFIX,
    SITE_IMAGE_MAX_BYTES,
    SITE_IMAGE_SPECS,
    toSiteSettings,
    type SiteImageKind,
    type SiteSettings,
} from '~/utils/siteSetting'
import { getR2FileName } from '~/utils/watermark'

// 網站設定（全站一筆，id 固定為 1）的讀寫與圖片處理
// 通知信用的網站簡稱：讀失敗時用預設簡稱，不讓寄信因此失敗
export async function getMailBrand(): Promise<string> {
    const settings = await getPublicSiteSettings().catch((error) => {
        console.error('[siteSetting] 讀取網站設定失敗，通知信改用預設簡稱', error)
        return null
    })
    return mailBrand(settings?.shortName)
}

const SETTING_ID = 1
export const SITE_SETTINGS_CACHE_KEY = 'site-settings'
const IMAGE_BUCKET = resolveR2BucketName(StorageBucket.images)!
const ALLOWED_INPUT_FORMATS = new Set(['png', 'jpeg', 'webp'])
const CONTENT_TYPES = { webp: 'image/webp', png: 'image/png', jpeg: 'image/jpeg' } as const
const EXTENSIONS = { webp: 'webp', png: 'png', jpeg: 'jpg' } as const

function imageUrlPrefix() {
    return `${process.env.R2_ENDPOINT}/${IMAGE_BUCKET}/`
}

export async function loadSiteSettings(): Promise<SiteSettings> {
    return toSiteSettings(await prisma.siteSetting.findUnique({ where: { id: SETTING_ID } }))
}

// 前台每一頁都會用：公開資料，走公開快取；寫入 /api/site-settings 成功後自動清除
export function getPublicSiteSettings() {
    return getCachedPublicData(SITE_SETTINGS_CACHE_KEY, () => loadSiteSettings())
}

// 圖片網址除了檔名前綴（parseSiteSettingsInput 已檢查），還要是本站 R2 images bucket 底下的單層檔名，不接受外部網址
function assertOwnImageUrl(url: string) {
    if (!url) return
    if (!url.startsWith(imageUrlPrefix()) || !getR2FileName(url) || url.slice(imageUrlPrefix().length).includes('/')) {
        throw createError({ statusCode: 400, message: '圖片網址不正確，請重新上傳' })
    }
}

// 儲存後才刪除換掉的舊圖（只刪網站設定自己上傳的檔案）；刪除失敗只記錄，不讓已成功的儲存變成失敗
export async function saveSiteSettings(input: SiteSettings): Promise<SiteSettings> {
    assertOwnImageUrl(input.logoUrl)
    assertOwnImageUrl(input.faviconUrl)
    assertOwnImageUrl(input.ogImageUrl)
    const before = await loadSiteSettings()
    const data = {
        ...input,
        announcementStartsAt: input.announcementStartsAt ? new Date(input.announcementStartsAt) : null,
        announcementEndsAt: input.announcementEndsAt ? new Date(input.announcementEndsAt) : null,
    }
    const saved = toSiteSettings(await prisma.siteSetting.upsert({
        where: { id: SETTING_ID },
        update: data,
        create: { id: SETTING_ID, ...data },
    }))
    await deleteSiteImages(getReplacedSiteImageUrls(before, saved))
    return saved
}

// 刪除網站設定上傳的圖：只接受本站 R2、網站設定前綴的檔名
export async function deleteSiteImages(urls: string[]) {
    await Promise.all(urls.map(async (url) => {
        const key = url.startsWith(imageUrlPrefix()) ? getR2FileName(url) : null
        if (!key || !key.startsWith(`${SITE_IMAGE_FILE_PREFIX}_`)) return
        try {
            await s3.send(new DeleteObjectCommand({ Bucket: IMAGE_BUCKET, Key: key }))
        } catch (error) {
            console.error('[siteSetting] 刪除舊圖失敗', key, error)
        }
    }))
}

// 上傳網站設定的圖：檢查實際檔案格式（不信任副檔名與 MIME），依用途重新縮放並轉檔（去掉原檔的中繼資料），檔名由 server 產生
export async function uploadSiteImage(kind: SiteImageKind, data: Buffer): Promise<string> {
    if (data.length > SITE_IMAGE_MAX_BYTES) throw createError({ statusCode: 400, message: '圖片不能超過 2MB' })
    const metadata = await sharp(data).metadata().catch(() => null)
    if (!metadata?.format || !ALLOWED_INPUT_FORMATS.has(metadata.format)) {
        throw createError({ statusCode: 400, message: '只接受 PNG、JPG、WebP 圖片' })
    }
    const spec = SITE_IMAGE_SPECS[kind]
    const pipeline = sharp(data).rotate().resize({
        width: spec.width,
        height: spec.height,
        fit: spec.fit,
        withoutEnlargement: spec.fit === 'inside',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    const output = spec.format === 'webp'
        ? pipeline.webp({ quality: 90 })
        : spec.format === 'png'
            ? pipeline.png()
            : pipeline.flatten({ background: '#ffffff' }).jpeg({ quality: 85 })
    const buffer = await output.toBuffer()
    const key = `${getSiteImageFilePrefix(kind)}${Date.now()}_${randomBytes(4).toString('hex')}.${EXTENSIONS[spec.format]}`
    await s3.send(new PutObjectCommand({ Bucket: IMAGE_BUCKET, Key: key, Body: buffer, ContentType: CONTENT_TYPES[spec.format] }))
    return `${imageUrlPrefix()}${key}`
}
