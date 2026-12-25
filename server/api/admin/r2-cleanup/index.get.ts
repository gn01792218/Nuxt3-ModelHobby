import { getSavedR2CleanupScan } from '@/server/utils/r2Cleanup'

// 上次的 R2 廢圖掃描結果（限站長），不重新掃描；從未掃描過時 scan 為 null
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return { scan: await getSavedR2CleanupScan() }
})
