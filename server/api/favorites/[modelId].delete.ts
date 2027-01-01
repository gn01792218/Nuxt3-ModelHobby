import { getRequestUser } from '@/server/utils/authUser'
import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import type { FavoriteToggleResult } from '~/utils/favorite'

// 取消收藏：與收藏共用同一個頻率限制計數；只回收藏數，不回其他收藏者
export default defineEventHandler(async (event): Promise<FavoriteToggleResult> => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })

    const modelId = parsePositiveInt(event.context.params?.modelId)
    if (!modelId) throw createError({ statusCode: 404, message: '找不到這個模型' })
    enforceFavoriteRateLimit(event, user.id)

    await prisma.favorite.deleteMany({
        where: { userId: user.id, modelId }
    })

    return { favorited: false, favoriteCount: await prisma.favorite.count({ where: { modelId } }) }
})
