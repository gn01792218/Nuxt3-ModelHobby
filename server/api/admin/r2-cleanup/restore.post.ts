import { restoreR2ObjectsFromTrash } from '@/server/utils/r2Cleanup'
import { parseR2CleanupItems } from '~/utils/r2Cleanup'

// 從垃圾區還原（限站長）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const items = parseR2CleanupItems(await readBody(event), { trash: true })
    if (typeof items === 'string') throw createError({ statusCode: 400, message: items })
    return await restoreR2ObjectsFromTrash(items)
})
