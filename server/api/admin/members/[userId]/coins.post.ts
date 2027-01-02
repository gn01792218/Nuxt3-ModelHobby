import { adjustCoins, getCoinSummary } from '@/server/utils/coin'
import { setNoStore } from '@/server/utils/order'
import { prisma } from '@/server/utils/prisma'
import { parseCoinAdjustInput } from '~/utils/coin'
import { isUuid } from '~/utils/uuid'

// 站長手動加減會員的模幣（補償、發錯扣回）：原因必填、會員在異動紀錄看得到，扣除不能扣到負數；回傳最新餘額與異動
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const userId = event.context.params?.userId
    if (!isUuid(userId)) throw createError({ statusCode: 404, message: '找不到這位會員，帳號可能已刪除' })
    const input = requireValidInput(parseCoinAdjustInput(await readBody(event)))
    const [account] = await prisma.$queryRaw<{ id: string }[]>`SELECT "id"::text AS "id" FROM auth.users WHERE "id" = ${userId}::uuid AND "deleted_at" IS NULL`
    if (!account) throw createError({ statusCode: 404, message: '找不到這位會員，帳號可能已刪除' })
    await adjustCoins(userId, input.delta, input.note)
    return await getCoinSummary(userId)
})
