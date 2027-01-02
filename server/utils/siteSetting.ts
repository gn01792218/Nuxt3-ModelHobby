import { prisma } from '@/server/utils/prisma'
import { getCachedPublicData } from '@/server/utils/publicCache'
import { assertOwnManagedImageUrl, deleteManagedImages, uploadManagedImage } from '@/server/utils/managedImage'
import {
    getReplacedSiteImageUrls,
    getSiteImageFilePrefix,
    mailBrand,
    SITE_IMAGE_FILE_PREFIX,
    SITE_IMAGE_SPECS,
    toSiteSettings,
    type SiteImageKind,
    type SiteSettings,
    type SiteSettingsInput,
} from '~/utils/siteSetting'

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

export async function loadSiteSettings(): Promise<SiteSettings> {
    return toSiteSettings(await prisma.siteSetting.findUnique({ where: { id: SETTING_ID } }))
}

// 前台每一頁都會用：公開資料，走公開快取；寫入 /api/site-settings 成功後自動清除
export function getPublicSiteSettings() {
    return getCachedPublicData(SITE_SETTINGS_CACHE_KEY, () => loadSiteSettings())
}

// 儲存後才刪除換掉的舊圖（只刪網站設定自己上傳的檔案）；圖片網址必須是本站 R2 的單層檔名（parseSiteSettingsInput 另外檢查前綴）
export async function saveSiteSettings(input: SiteSettingsInput): Promise<SiteSettings> {
    assertOwnManagedImageUrl(input.logoUrl)
    assertOwnManagedImageUrl(input.faviconUrl)
    assertOwnManagedImageUrl(input.ogImageUrl)
    assertOwnManagedImageUrl(input.coinImageUrl)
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
    await deleteManagedImages(urls, `${SITE_IMAGE_FILE_PREFIX}_`)
}

// 上傳網站設定的圖：依用途縮放轉檔（server/utils/managedImage.ts）
export async function uploadSiteImage(kind: SiteImageKind, data: Buffer): Promise<string> {
    return await uploadManagedImage(SITE_IMAGE_SPECS[kind], getSiteImageFilePrefix(kind), data)
}
