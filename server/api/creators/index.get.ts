import { getPublicCreators } from '@/server/utils/creator'
import { withPublicCdnCache } from '@/server/utils/cdnCache'

// 作者頻道清單（作品卡片的作者名稱、作者列表頁）：公開，走公開快取與 CDN 快取；依排序，第一個是預設頻道
export default defineEventHandler(async (event) => {
    return withPublicCdnCache(event, await getPublicCreators())
})
