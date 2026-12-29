import { prisma } from '@/server/utils/prisma'
import { deleteCreatorImages } from '@/server/utils/creator'

// owner 刪除剛上傳、但頻道儲存失敗而沒用到的圖：只刪頻道前綴的檔案，任何頻道正在使用的圖不刪
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const urls = Array.isArray(body?.urls) ? body.urls.filter((url: unknown): url is string => typeof url === 'string').slice(0, 2) : []
    if (!urls.length) return { success: true }
    const inUse = await prisma.creator.findMany({
        where: { OR: [{ avatarUrl: { in: urls } }, { bannerUrl: { in: urls } }] },
        select: { avatarUrl: true, bannerUrl: true },
    })
    const used = new Set(inUse.flatMap(creator => [creator.avatarUrl, creator.bannerUrl]))
    await deleteCreatorImages(urls.filter((url: string) => !used.has(url)))
    return { success: true }
})
