import { uploadCreatorImage } from '@/server/utils/creator'
import { CREATOR_IMAGE_KINDS, type CreatorImageKind } from '~/utils/creator'

// owner 上傳頻道的頭像或封面橫幅：server 檢查格式並裁切轉檔，回傳網址；要等 PUT /api/creators/[id] 儲存後才會被使用
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const form = await readMultipartFormData(event)
    const file = form?.find(part => part.name === 'file')
    const kind = form?.find(part => part.name === 'kind')?.data.toString() as CreatorImageKind | undefined
    if (!file?.data?.length) throw createError({ statusCode: 400, message: '請選擇圖片' })
    if (!kind || !CREATOR_IMAGE_KINDS.includes(kind)) throw createError({ statusCode: 400, message: '圖片用途不正確' })
    return { url: await uploadCreatorImage(kind, file.data) }
})
