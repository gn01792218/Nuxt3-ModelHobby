import { serverSupabaseUser } from '#supabase/server'
import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 收藏模型：開放所有登入者，userId 一律取自 token；有頻率限制避免腳本狂刷收藏數
export default defineEventHandler(async (event) => {
    const user = await serverSupabaseUser(event).catch(() => null)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })

    const modelId = parsePositiveInt(event.context.params?.modelId)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })
    enforceFavoriteRateLimit(event, user.id)

    const model = await prisma.myModel.findUnique({ where: { id: modelId }, select: { id: true } })
    if (!model) throw createError({ statusCode: 404, message: '找不到這個模型' })

    await prisma.favorite.upsert({
        where: { userId_modelId: { userId: user.id, modelId } },
        update: {},
        create: { userId: user.id, modelId },
    })

    return await prisma.favorite.findMany({
        where: { modelId },
        select: { userId: true }
    })
})
