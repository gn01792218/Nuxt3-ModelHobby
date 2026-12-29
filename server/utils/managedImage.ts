import { randomBytes } from 'node:crypto'
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import sharp from 'sharp'
import { s3 } from '@/server/utils/S3'
import { StorageBucket } from '~/types/storage'
import { resolveR2BucketName } from '~/utils/r2Cleanup'
import { MANAGED_IMAGE_MAX_BYTES, type ManagedImageSpec } from '~/utils/managedImage'
import { getR2FileName } from '~/utils/watermark'

// 網站設定、作者頻道等「由 server 檢查並重新輸出」的圖片：存在 R2 images bucket，檔名由 server 產生
const IMAGE_BUCKET = resolveR2BucketName(StorageBucket.images)!
const ALLOWED_INPUT_FORMATS = new Set(['png', 'jpeg', 'webp'])
const CONTENT_TYPES = { webp: 'image/webp', png: 'image/png', jpeg: 'image/jpeg' } as const
const EXTENSIONS = { webp: 'webp', png: 'png', jpeg: 'jpg' } as const

function imageUrlPrefix() {
    return `${process.env.R2_ENDPOINT}/${IMAGE_BUCKET}/`
}

// 圖片網址除了檔名前綴（各用途的輸入檢查已檢查），還要是本站 R2 images bucket 底下的單層檔名，不接受外部網址
export function assertOwnManagedImageUrl(url: string) {
    if (!url) return
    if (!url.startsWith(imageUrlPrefix()) || !getR2FileName(url) || url.slice(imageUrlPrefix().length).includes('/')) {
        throw createError({ statusCode: 400, message: '圖片網址不正確，請重新上傳' })
    }
}

// 刪除圖片：只接受本站 R2、檔名以 filePrefix 開頭的檔案；刪除失敗只記錄，不讓已成功的儲存變成失敗
export async function deleteManagedImages(urls: string[], filePrefix: string) {
    await Promise.all(urls.map(async (url) => {
        const key = url.startsWith(imageUrlPrefix()) ? getR2FileName(url) : null
        if (!key || !key.startsWith(filePrefix)) return
        try {
            await s3.send(new DeleteObjectCommand({ Bucket: IMAGE_BUCKET, Key: key }))
        } catch (error) {
            console.error('[managedImage] 刪除圖片失敗', key, error)
        }
    }))
}

// 上傳：檢查實際檔案格式（不信任副檔名與 MIME），依規格重新縮放並轉檔（去掉原檔的中繼資料），檔名 `<filePrefix><時間>_<亂數>` 由 server 產生
export async function uploadManagedImage(spec: ManagedImageSpec, filePrefix: string, data: Buffer): Promise<string> {
    if (data.length > MANAGED_IMAGE_MAX_BYTES) throw createError({ statusCode: 400, message: '圖片不能超過 2MB' })
    const metadata = await sharp(data).metadata().catch(() => null)
    if (!metadata?.format || !ALLOWED_INPUT_FORMATS.has(metadata.format)) {
        throw createError({ statusCode: 400, message: '只接受 PNG、JPG、WebP 圖片' })
    }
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
    const key = `${filePrefix}${Date.now()}_${randomBytes(4).toString('hex')}.${EXTENSIONS[spec.format]}`
    await s3.send(new PutObjectCommand({ Bucket: IMAGE_BUCKET, Key: key, Body: buffer, ContentType: CONTENT_TYPES[spec.format] }))
    return `${imageUrlPrefix()}${key}`
}
