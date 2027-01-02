import { getRequestUser } from '@/server/utils/authUser'
import { getCoinSummary } from '@/server/utils/coin'

// 會員：自己的模幣餘額與最近異動（優惠券與模幣頁），userId 只取自 token
export default defineEventHandler(async (event) => {
    const user = await getRequestUser(event)
    if (!user) throw createError({ statusCode: 401, message: '請先登入' })
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    return await getCoinSummary(user.id)
})
