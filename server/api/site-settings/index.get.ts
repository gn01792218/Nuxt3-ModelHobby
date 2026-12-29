import { getPublicSiteSettings } from '@/server/utils/siteSetting'

// 網站設定（站名、頁首文字、Logo、分頁圖示、分享預覽圖、公告）：公開，前台每一頁都會用，走公開快取
export default defineEventHandler(async () => {
    return await getPublicSiteSettings()
})
