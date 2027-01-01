import { getRequestUser } from '@/server/utils/authUser'
import { listMyPokeWins } from '@/server/utils/pokeGame'

// 會員：自己在洞洞樂戳中的獎品與發獎狀態（我的禮物頁）；userId 只取自 token
export default defineEventHandler(async (event) => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, message: '請先登入' })
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    return await listMyPokeWins(user.id)
})
