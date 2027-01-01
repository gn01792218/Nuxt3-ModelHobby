import { getRequestUser } from '@/server/utils/authUser'
import { getMyPokeStatus } from '@/server/utils/pokeGame'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 會員：剩餘次數、在這一盤（query 的 boardId）戳了幾洞、Email 是否已驗證；userId 只取自 token
export default defineEventHandler(async (event) => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, message: '請先登入' })
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    return await getMyPokeStatus(user.id, parsePositiveInt(getQuery(event).boardId))
})
