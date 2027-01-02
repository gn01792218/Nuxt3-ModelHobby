import type { Prisma } from '@prisma/client'
import { CopyObjectCommand, DeleteObjectsCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'
import { prisma } from '@/server/utils/prisma'
import { s3 } from '@/server/utils/S3'
import { StorageBucket } from '~/types/storage'
import {
    createReferenceMatcher,
    findOrphanObjects,
    fromTrashKey,
    getR2CleanupItemId,
    isTrashExpired,
    R2_TRASH_PREFIX,
    resolveR2BucketName,
    toTrashKey,
    withTrashExpiry,
    type R2CleanupItem,
    type R2CleanupSnapshot,
    type R2ObjectInfo,
} from '~/utils/r2Cleanup'

const BUCKETS = Object.values(StorageBucket)
const COPY_CONCURRENCY = 8

function r2Name(bucket: StorageBucket): string {
    return resolveR2BucketName(bucket)!
}

async function listObjects(bucket: StorageBucket, prefix?: string): Promise<R2ObjectInfo[]> {
    const objects: R2ObjectInfo[] = []
    let token: string | undefined
    do {
        const res = await s3.send(new ListObjectsV2Command({ Bucket: r2Name(bucket), Prefix: prefix, ContinuationToken: token }))
        for (const item of res.Contents ?? []) {
            if (!item.Key) continue
            objects.push({ key: item.Key, size: item.Size ?? 0, lastModified: (item.LastModified ?? new Date(0)).toISOString() })
        }
        token = res.IsTruncated ? res.NextContinuationToken : undefined
    } while (token)
    return objects
}

// 資料庫所有可能引用 R2 圖片的欄位：圖片陣列與會內嵌圖片的描述/範本文字；新增存圖片的欄位時要加進來，否則會被當成廢圖
async function loadReferenceMatcher() {
    const [models, finishInfos, listings, templates, conditionTexts, watermarks, siteSettings, creators, pokeBoards] = await prisma.$transaction([
        prisma.myModel.findMany({ select: { main_img: true, panting_guide: true, imgs: true } }),
        prisma.modelFinishInfo.findMany({ select: { process_imgs: true, gallery: true, description: true } }),
        prisma.listing.findMany({ select: { imgs: true, description: true } }),
        prisma.listingTemplate.findMany({ select: { content: true } }),
        prisma.listingConditionText.findMany({ select: { content: true } }),
        prisma.watermark.findMany({ select: { logoUrl: true } }),
        prisma.siteSetting.findMany({ select: { logoUrl: true, faviconUrl: true, ogImageUrl: true, coinImageUrl: true } }),
        prisma.creator.findMany({ select: { avatarUrl: true, bannerUrl: true, bio: true } }),
        prisma.pokeBoard.findMany({ select: { posterUrl: true } }),
    ])
    return createReferenceMatcher([
        ...models.flatMap(model => [model.main_img, ...model.panting_guide, ...model.imgs]),
        ...finishInfos.flatMap(info => [...info.process_imgs, ...info.gallery, info.description]),
        ...listings.flatMap(listing => [...listing.imgs, listing.description]),
        ...templates.map(template => template.content),
        ...conditionTexts.map(text => text.content),
        ...watermarks.map(watermark => watermark.logoUrl),
        ...siteSettings.flatMap(setting => [setting.logoUrl, setting.faviconUrl, setting.ogImageUrl, setting.coinImageUrl]),
        ...creators.flatMap(creator => [creator.avatarUrl, creator.bannerUrl, creator.bio]),
        ...pokeBoards.map(board => board.posterUrl),
    ])
}

async function scanR2Objects(): Promise<R2CleanupSnapshot> {
    const now = Date.now()
    const isReferenced = await loadReferenceMatcher()
    const results = await Promise.all(BUCKETS.map(async (bucket) => {
        const objects = await listObjects(bucket)
        const { orphans, recentCount } = findOrphanObjects(objects, isReferenced, now)
        const trash = objects.filter(object => object.key.startsWith(R2_TRASH_PREFIX))
        return {
            orphans: orphans.map(object => ({ bucket, ...object })),
            trash: trash.map(object => ({ bucket, ...object })),
            recentCount,
        }
    }))
    return {
        orphans: results.flatMap(result => result.orphans),
        trash: results.flatMap(result => result.trash),
        recentCount: results.reduce((sum, result) => sum + result.recentCount, 0),
    }
}

const SCAN_ID = 1 //全站只留最近一次掃描結果

// 掃描並覆寫上次結果，之後進頁面不用重掃就看得到
export async function scanAndSaveR2Cleanup() {
    const snapshot = await scanR2Objects()
    const data = { result: snapshot as unknown as Prisma.InputJsonObject, scannedAt: new Date() }
    const { scannedAt } = await prisma.r2CleanupScan.upsert({ where: { id: SCAN_ID }, create: { id: SCAN_ID, ...data }, update: data, select: { scannedAt: true } })
    return { ...withTrashExpiry(snapshot, Date.now()), scannedAt }
}

// 上次掃描結果，從未掃描過回 null；只供顯示，移動與刪除時都會重新判斷
export async function getSavedR2CleanupScan() {
    const saved = await prisma.r2CleanupScan.findUnique({ where: { id: SCAN_ID } })
    if (!saved) return null
    return { ...withTrashExpiry(saved.result as unknown as R2CleanupSnapshot, Date.now()), scannedAt: saved.scannedAt }
}

async function runLimited<T>(items: T[], task: (item: T) => Promise<void>) {
    const queue = [...items]
    await Promise.all(Array.from({ length: Math.min(COPY_CONCURRENCY, queue.length) }, async () => {
        while (queue.length) await task(queue.shift()!)
    }))
}

async function deleteKeys(bucket: StorageBucket, keys: string[]) {
    for (let i = 0; i < keys.length; i += 1000) {
        const chunk = keys.slice(i, i + 1000)
        await s3.send(new DeleteObjectsCommand({ Bucket: r2Name(bucket), Delete: { Objects: chunk.map(Key => ({ Key })), Quiet: true } }))
    }
}

function copySource(bucket: StorageBucket, key: string) {
    return `${r2Name(bucket)}/${key.split('/').map(encodeURIComponent).join('/')}`
}

// 移到垃圾區：不信任前端清單，送出當下重新掃描，只移動仍判定為廢圖（未被引用且超過保護期）的檔案
export async function moveR2ObjectsToTrash(items: R2CleanupItem[]) {
    const { orphans } = await scanR2Objects()
    const orphanIds = new Set(orphans.map(getR2CleanupItemId))
    const targets = items.filter(item => orphanIds.has(getR2CleanupItemId(item)))
    const moved: R2CleanupItem[] = []
    await runLimited(targets, async (item) => {
        await s3.send(new CopyObjectCommand({ Bucket: r2Name(item.bucket), Key: toTrashKey(item.key), CopySource: copySource(item.bucket, item.key) }))
        moved.push(item)
    })
    for (const bucket of BUCKETS) {
        await deleteKeys(bucket, moved.filter(item => item.bucket === bucket).map(item => item.key))
    }
    return { moved: moved.length, skipped: items.length - moved.length }
}

// 還原：只處理垃圾區裡確實存在的檔案，複製回原本的檔名後刪掉垃圾區那份
export async function restoreR2ObjectsFromTrash(items: R2CleanupItem[]) {
    const restored: R2CleanupItem[] = []
    for (const bucket of BUCKETS) {
        const wanted = items.filter(item => item.bucket === bucket)
        if (!wanted.length) continue
        const existing = new Set((await listObjects(bucket, R2_TRASH_PREFIX)).map(object => object.key))
        await runLimited(wanted.filter(item => existing.has(item.key)), async (item) => {
            await s3.send(new CopyObjectCommand({ Bucket: r2Name(bucket), Key: fromTrashKey(item.key), CopySource: copySource(bucket, item.key) }))
            restored.push(item)
        })
        await deleteKeys(bucket, restored.filter(item => item.bucket === bucket).map(item => item.key))
    }
    return { restored: restored.length, skipped: items.length - restored.length }
}

// 永久刪除：只刪垃圾區內放滿保留天數的檔案，期限由 server 判斷
export async function purgeExpiredR2Trash() {
    const now = Date.now()
    let purged = 0
    for (const bucket of BUCKETS) {
        const expired = (await listObjects(bucket, R2_TRASH_PREFIX)).filter(object => isTrashExpired(object.lastModified, now))
        await deleteKeys(bucket, expired.map(object => object.key))
        purged += expired.length
    }
    return { purged }
}
