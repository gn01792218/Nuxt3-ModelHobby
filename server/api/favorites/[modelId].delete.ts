import { serverSupabaseUser } from '#supabase/server'
import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 取消收藏：與收藏共用同一個頻率限制計數
export default defineEventHandler(async (event) => {
    const user = await serverSupabaseUser(event).catch(() => null)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })

    const modelId = parsePositiveInt(event.context.params?.modelId)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })
    enforceFavoriteRateLimit(event, user.id)

    await prisma.favorite.deleteMany({
        where: { userId: user.id, modelId }
    })

    return await prisma.favorite.findMany({
        where: { modelId },
        select: { userId: true }
    })
})
