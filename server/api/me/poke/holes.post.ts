import { getRequestUser } from '@/server/utils/authUser'
import { enforcePokeRateLimit } from '@/server/utils/memberRateLimit'
import { pokeHole } from '@/server/utils/pokeGame'

// 會員：戳一個洞（body.position）；頻率限制先計次，次數、每人上限、洞有沒有被戳走都在交易裡檢查；userId 只取自 token
export default defineEventHandler(async (event) => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, message: '請先登入' })
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    enforcePokeRateLimit(event, user.id)
    const body = await readBody(event)
    return await pokeHole(event, user, body?.position)
})
