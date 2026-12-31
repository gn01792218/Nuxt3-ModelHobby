import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { createShareToken, readStoredProgress, requireMyGift } from '@/server/utils/digitalKit'
import { isKitComplete } from '~/utils/digitalKit'

// 收禮者：開關自己作品的公開展示頁（加頻率限制）；只有已全部組裝完成的作品能公開，關閉後舊網址失效
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    setNoStore(event)
    enforceKitShareRateLimit(event, user.id)
    const { gift, kit } = await requireMyGift(event, user)
    const body = await readBody(event).catch(() => null)
    if (typeof body?.enabled !== 'boolean') throw createError({ statusCode: 400, message: '資料格式不正確' })
    if (!body.enabled) {
        await prisma.digitalKitGift.update({ where: { id: gift.id }, data: { shareToken: null } })
        return { shareToken: null }
    }
    const progress = readStoredProgress(gift, kit)
    if (!progress || !isKitComplete(kit, progress.assembled)) throw createError({ statusCode: 409, message: '全部組裝完成後才能公開展示' })
    if (gift.shareToken) return { shareToken: gift.shareToken }
    const { shareToken } = await prisma.digitalKitGift.update({ where: { id: gift.id }, data: { shareToken: createShareToken() }, select: { shareToken: true } })
    return { shareToken }
})
