import { uploadSiteImage } from '@/server/utils/siteSetting'
import { SITE_IMAGE_KINDS, type SiteImageKind } from '~/utils/siteSetting'

// owner 上傳網站設定用的圖（Logo、分頁圖示、分享預覽圖）：server 檢查格式並依用途縮放轉檔，回傳網址；要等 PUT /api/site-settings 儲存後才會被使用
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const form = await readMultipartFormData(event)
    const file = form?.find(part => part.name === 'file')
    const kind = form?.find(part => part.name === 'kind')?.data.toString() as SiteImageKind | undefined
    if (!file?.data?.length) throw createError({ statusCode: 400, message: '請選擇圖片' })
    if (!kind || !SITE_IMAGE_KINDS.includes(kind)) throw createError({ statusCode: 400, message: '圖片用途不正確' })
    return { url: await uploadSiteImage(kind, file.data) }
})
