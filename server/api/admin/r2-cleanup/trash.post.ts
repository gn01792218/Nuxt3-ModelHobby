import { moveR2ObjectsToTrash } from '@/server/utils/r2Cleanup'
import { parseR2CleanupItems } from '~/utils/r2Cleanup'

// 把廢圖移到垃圾區（限站長）：送出當下重新判斷，仍被引用或在保護期內的檔案會略過
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const items = parseR2CleanupItems(await readBody(event), { trash: false })
    if (typeof items === 'string') throw createError({ statusCode: 400, message: items })
    return await moveR2ObjectsToTrash(items)
})
