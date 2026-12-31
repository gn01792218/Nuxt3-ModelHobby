import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { requireMyGift } from '@/server/utils/digitalKit'

// 收禮者：拆開禮盒時記下拆封時間（只能拆自己的禮物、跟存進度共用頻率限制）；已拆過就不改
export default defineEventHandler(async (event): Promise<{ openedAt: string }> => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceKitProgressRateLimit(event, user.id)
    const { gift } = await requireMyGift(event, user)
    if (gift.openedAt) return { openedAt: gift.openedAt.toISOString() }
    const { openedAt } = await prisma.digitalKitGift.update({ where: { id: gift.id }, data: { openedAt: new Date() }, select: { openedAt: true } })
    return { openedAt: openedAt!.toISOString() }
})
