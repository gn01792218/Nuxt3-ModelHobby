import { scanR2Cleanup } from '@/server/utils/r2Cleanup'

// R2 廢圖掃描（限站長）：列出資料庫沒引用且超過保護期的檔案，以及垃圾區內容
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return await scanR2Cleanup()
})
