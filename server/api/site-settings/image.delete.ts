import { deleteSiteImages, loadSiteSettings } from '@/server/utils/siteSetting'
import { SITE_IMAGE_KINDS } from '~/utils/siteSetting'

// owner 刪除剛上傳、但網站設定儲存失敗而沒用到的圖：只刪網站設定前綴的檔案，目前設定正在使用的圖不刪
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const urls = Array.isArray(body?.urls) ? body.urls.filter((url: unknown): url is string => typeof url === 'string').slice(0, SITE_IMAGE_KINDS.length) : []
    const current = await loadSiteSettings()
    const inUse = new Set([current.logoUrl, current.faviconUrl, current.ogImageUrl, current.coinImageUrl])
    await deleteSiteImages(urls.filter((url: string) => !inUse.has(url)))
    return { success: true }
})
