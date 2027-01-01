import { prisma } from '@/server/utils/prisma'
import { rethrowNotFound } from '@/server/utils/requireValidInput'
import { getCachedPublicData } from '@/server/utils/publicCache'
import { assertOwnManagedImageUrl, deleteManagedImages, uploadManagedImage } from '@/server/utils/managedImage'
import {
    CREATOR_IMAGE_FILE_PREFIX,
    CREATOR_IMAGE_SPECS,
    getCreatorImageFilePrefix,
    getReplacedCreatorImageUrls,
    isValidCreatorSlug,
    toCreatorSummary,
    type Creator,
    type CreatorImageKind,
    type CreatorInput,
    type CreatorSummary,
} from '~/utils/creator'
import { toCreator } from '~/utils/creatorInput'

// 作者頻道的讀寫與圖片處理；全部是公開資料，寫入 /api/creators 成功後清掉全部公開快取
export const CREATORS_CACHE_KEY = 'creators'
const ORDER_BY = [{ sortOrder: 'asc' as const }, { id: 'asc' as const }]

// 全站清單（卡片的作者名稱、作者列表頁）：依排序，第一個是預設頻道
export function getPublicCreators(): Promise<CreatorSummary[]> {
    return getCachedPublicData(CREATORS_CACHE_KEY, async () => {
        const rows = await prisma.creator.findMany({
            orderBy: ORDER_BY,
            select: { id: true, slug: true, name: true, avatarUrl: true, bannerUrl: true },
        })
        return rows.map(toCreatorSummary)
    })
}

// 頻道頁：代稱格式不對直接當作找不到，不查資料庫也不寫快取
export async function getPublicCreatorBySlug(slug: string): Promise<Creator | null> {
    if (!isValidCreatorSlug(slug)) return null
    return await getCachedPublicData(`creator:${slug}`, async () => {
        const row = await prisma.creator.findUnique({
            where: { slug },
            select: { id: true, slug: true, name: true, avatarUrl: true, bannerUrl: true, bio: true, links: true },
        })
        return row ? toCreator(row) : null
    })
}

// 站長修改頻道：圖片必須是本站 R2 的單層檔名（parseCreatorInput 另外檢查前綴），代稱重複回 409；儲存成功後才刪掉換下來的舊圖
export async function saveCreator(id: number, input: CreatorInput): Promise<Creator> {
    assertOwnManagedImageUrl(input.avatarUrl)
    assertOwnManagedImageUrl(input.bannerUrl)
    const before = await prisma.creator.findUnique({ where: { id }, select: { avatarUrl: true, bannerUrl: true } })
    if (!before) throw createError({ statusCode: 404, message: '找不到這個頻道' })
    const row = await prisma.creator.update({ where: { id }, data: input }).catch((error) => {
        if (error?.code === 'P2002') throw createError({ statusCode: 409, message: '這個網址代稱已經被其他頻道使用' })
        rethrowNotFound(error, '找不到這個頻道')
    })
    const saved = toCreator(row)
    await deleteCreatorImages(getReplacedCreatorImageUrls(before, saved))
    return saved
}

// 完成資訊選的頻道必須存在
export async function assertCreatorExists(creatorId: number | null) {
    if (!creatorId) return
    const creator = await prisma.creator.findUnique({ where: { id: creatorId }, select: { id: true } })
    if (!creator) throw createError({ statusCode: 400, message: '找不到選擇的創作者頻道，請重新整理後再試' })
}

export async function deleteCreatorImages(urls: string[]) {
    await deleteManagedImages(urls, `${CREATOR_IMAGE_FILE_PREFIX}_`)
}

export async function uploadCreatorImage(kind: CreatorImageKind, data: Buffer): Promise<string> {
    return await uploadManagedImage(CREATOR_IMAGE_SPECS[kind], getCreatorImageFilePrefix(kind), data)
}
