import { uploadPokePoster } from '@/server/utils/pokeGame'

// 站長：上傳盤面海報圖，server 檢查格式並裁成橫式，回傳網址；要等盤面儲存後才會被使用
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const form = await readMultipartFormData(event)
    const file = form?.find(part => part.name === 'file')
    if (!file?.data?.length) throw createError({ statusCode: 400, message: '請選擇圖片' })
    return { url: await uploadPokePoster(file.data) }
})
