import { scanAndSaveR2Cleanup } from '@/server/utils/r2Cleanup'

// 重新掃描 R2 廢圖並存成最新結果（限站長）：列出資料庫沒引用且超過保護期的檔案，以及垃圾區內容
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return await scanAndSaveR2Cleanup()
})
