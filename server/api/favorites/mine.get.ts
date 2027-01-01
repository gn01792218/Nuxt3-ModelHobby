import { getRequestUser } from '@/server/utils/authUser'
import { prisma } from '@/server/utils/prisma'

// 登入者自己收藏的模型 id（收藏按鈕的實心/空心、我的收藏頁）：userId 一律取自 token，只回自己的，未登入回 401
export default defineEventHandler(async (event): Promise<number[]> => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
    //依登入者不同的內容，不准被任何共用快取存起來
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    const favorites = await prisma.favorite.findMany({ where: { userId: user.id }, select: { modelId: true } })
    return favorites.map(favorite => favorite.modelId)
})
