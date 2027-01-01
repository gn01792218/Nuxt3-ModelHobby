import { getRequestUser } from '@/server/utils/authUser'
import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import type { FavoriteToggleResult } from '~/utils/favorite'

// 收藏模型：開放所有登入者，userId 一律取自 token；有頻率限制避免腳本狂刷收藏數；只回收藏數，不回其他收藏者
export default defineEventHandler(async (event): Promise<FavoriteToggleResult> => {
    const user = await getRequestUser(event)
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

    return { favorited: true, favoriteCount: await prisma.favorite.count({ where: { modelId } }) }
})
