import { getCachedPublicModelList } from '@/server/utils/myModel'

// 公開模型清單（首頁、藝廊等，每一頁 SSR 都會寫進頁面原始碼）：只帶前台用得到的模型與欄位，詳細資料走 /api/myModels/public/[id]，完整資料走站長專用的 /api/myModels/admin
export default defineEventHandler(async () => {
    return await getCachedPublicModelList()
})
