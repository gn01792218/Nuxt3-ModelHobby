import { getPublicCreators } from '@/server/utils/creator'

// 作者頻道清單（作品卡片的作者名稱、作者列表頁）：公開，走公開快取；依排序，第一個是預設頻道
export default defineEventHandler(async () => {
    return await getPublicCreators()
})
