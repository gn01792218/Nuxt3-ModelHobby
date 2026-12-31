import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { isShareToken, readStoredProgress } from '@/server/utils/digitalKit'
import { findKit } from '@/server/kits'
import type { KitShowcase } from '~/types/digitalKit'
import { isKitComplete } from '~/utils/digitalKit'

// 公開：收禮者開啟的作品展示頁（網址代碼無法猜測）；只回套件、進度與收禮者自己設的暱稱，不回 Email、userId 與祝福
export default defineEventHandler(async (event): Promise<KitShowcase> => {
    setNoStore(event)
    const token = getRouterParam(event, 'token')
    const notFound = () => createError({ statusCode: 404, message: '找不到這件作品，可能已關閉公開展示' })
    if (!isShareToken(token)) throw notFound()
    const gift = await prisma.digitalKitGift.findUnique({ where: { shareToken: token }, select: { kitSlug: true, userId: true, progress: true, completedAt: true } })
    const kit = gift ? findKit(gift.kitSlug) : null
    const progress = gift && kit ? readStoredProgress(gift, kit) : null
    if (!gift || !kit || !progress || !isKitComplete(kit, progress.assembled)) throw notFound()
    const profile = await prisma.profile.findUnique({ where: { userId: gift.userId }, select: { name: true } })
    return {
        kitDefinition: kit,
        progress: { ...progress, stage: 'done' },
        builderName: profile?.name.trim() ?? '',
        completedAt: gift.completedAt?.toISOString() ?? null,
    }
})
