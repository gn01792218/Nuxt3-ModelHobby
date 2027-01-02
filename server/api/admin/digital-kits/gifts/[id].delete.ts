import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { listAdminKits } from '@/server/utils/digitalKit'
import { addCoins } from '@/server/utils/coin'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// 站長：收回送錯的禮物（收禮者的組裝進度與公開展示頁一起刪除）；會員用模幣兌換的，同一個交易裡退回花掉的模幣
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const id = parsePositiveInt(getRouterParam(event, 'id'))
    if (!id) throw createError({ statusCode: 404, message: '找不到這份禮物，可能已被收回' })
    await prisma.$transaction(async (tx) => {
        const gift = await tx.digitalKitGift.findUnique({ where: { id }, select: { userId: true, kitSlug: true, coinSpent: true } })
        const { count } = await tx.digitalKitGift.deleteMany({ where: { id } })
        if (!gift || !count) throw createError({ statusCode: 404, message: '找不到這份禮物，可能已被收回' })
        if (gift.coinSpent) await addCoins(tx, gift.userId, gift.coinSpent, 'kit-revoke', { kitSlug: gift.kitSlug })
    })
    return await listAdminKits()
})
