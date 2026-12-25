import { prisma } from '@/server/utils/prisma'
import { isValidModelOptionOrder } from '~/utils/modelOption'

const CHANGED_MESSAGE = '選項清單已經變動，請重新整理後再試'

// owner：調整某種類的排序，ids 要剛好是該種類現有的全部選項（依新順序）；回傳更新後的後台清單
// 檢查與更新在同一個交易裡，並與新增共用 advisory lock，中途有選項被新增或刪除時回 409
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const kind = requireModelOptionKind(body?.kind)

    await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('model-option'))`
        const existing = await tx.modelOption.findMany({ where: { kind }, select: { id: true } })
        if (!isValidModelOptionOrder(body?.ids, existing.map(option => option.id))) throw createError({ statusCode: 409, message: CHANGED_MESSAGE })
        const ids = body.ids as number[]
        //一句 SQL 依陣列順序寫入 sortOrder（逐筆更新在選項多時會超過交易時限）
        const count = await tx.$executeRaw`
            UPDATE "ModelOption" AS o SET "sortOrder" = v.ord, "updatedAt" = CURRENT_TIMESTAMP
            FROM unnest(${ids}::int[]) WITH ORDINALITY AS v(id, ord)
            WHERE o."id" = v.id AND o."kind" = ${kind}`
        if (count !== ids.length) throw createError({ statusCode: 409, message: CHANGED_MESSAGE })
    })
    return await loadModelOptionAdminData()
})
