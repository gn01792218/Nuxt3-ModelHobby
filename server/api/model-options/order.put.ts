import { prisma } from '@/server/utils/prisma'
import { isValidModelOptionOrder } from '~/utils/modelOption'

// owner：調整某種類的排序，ids 要剛好是該種類現有的全部選項（依新順序）；回傳更新後的後台清單
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const kind = requireModelOptionKind(body?.kind)
    const existing = await prisma.modelOption.findMany({ where: { kind }, select: { id: true } })
    if (!isValidModelOptionOrder(body?.ids, existing.map(option => option.id))) {
        throw createError({ statusCode: 409, message: '選項清單已經變動，請重新整理後再試' })
    }
    const ids = body.ids as number[]
    await prisma.$transaction(ids.map((id, index) => prisma.modelOption.update({ where: { id }, data: { sortOrder: index + 1 } })))
    return await loadModelOptionAdminData()
})
