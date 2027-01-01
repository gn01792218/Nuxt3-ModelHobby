import { getCachedPublicModelList } from '@/server/utils/myModel'
import { withPublicCdnCache } from '@/server/utils/cdnCache'

// 公開模型清單（首頁、作品展示、作者頁 SSR，其他頁面在瀏覽器端需要時才抓）：只帶前台用得到的模型與欄位，走公開快取與 CDN 快取；
// 詳細資料走 /api/myModels/public/[id]，完整資料走站長專用的 /api/myModels/admin
export default defineEventHandler(async (event) => {
    return withPublicCdnCache(event, await getCachedPublicModelList())
})
