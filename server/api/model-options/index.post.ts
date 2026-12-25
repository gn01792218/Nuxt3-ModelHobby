import { prisma } from '@/server/utils/prisma'
import { MODEL_OPTION_LABELS, MODEL_OPTION_MAX_COUNT, normalizeModelOptionName } from '~/utils/modelOption'

// owner：新增選項，排在該種類最後；同種類不能重複、數量有上限；回傳更新後的後台清單
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const kind = requireModelOptionKind(body?.kind)
    const { name, error } = normalizeModelOptionName(kind, body?.name)
    if (error !== undefined) throw createError({ statusCode: 400, message: error })

    try {
        await prisma.$transaction(async (tx) => {
            //同時新增時用 advisory lock 排隊，數量上限與排序位置才不會算錯
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('model-option'))`
            const [count, last] = await Promise.all([
                tx.modelOption.count({ where: { kind } }),
                tx.modelOption.findFirst({ where: { kind }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } }),
            ])
            if (count >= MODEL_OPTION_MAX_COUNT) throw createError({ statusCode: 400, message: `${MODEL_OPTION_LABELS[kind]}最多 ${MODEL_OPTION_MAX_COUNT} 個` })
            await tx.modelOption.create({ data: { kind, name, sortOrder: (last?.sortOrder ?? 0) + 1 } })
        })
    }
    catch (e) {
        rethrowDuplicateOption(e, kind, name)
    }
    return await loadModelOptionAdminData()
})
