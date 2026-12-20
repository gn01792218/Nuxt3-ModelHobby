import { purgeExpiredR2Trash } from '@/server/utils/r2Cleanup'

// 永久刪除垃圾區內放滿保留天數的檔案（限站長），無法復原
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    return await purgeExpiredR2Trash()
})
