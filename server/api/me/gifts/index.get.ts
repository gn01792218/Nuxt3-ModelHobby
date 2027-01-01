import { prisma } from '@/server/utils/prisma'
import { requireUser, setNoStore } from '@/server/utils/order'
import { findGiftSourceTitles, toMyKitGift } from '@/server/utils/digitalKit'
import { findKit } from '@/server/kits'
import type { MyKitGift } from '~/types/digitalKit'
import { numberKitGiftCopies } from '~/utils/digitalKit'

// 會員：我收到的數位套件（userId 只取自 token），新的在前；套件已下架的不列
export default defineEventHandler(async (event): Promise<MyKitGift[]> => {
    const user = await requireUser(event)
    setNoStore(event)
    const gifts = await prisma.digitalKitGift.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } })
    const sourceTitle = await findGiftSourceTitles(gifts)
    const copies = numberKitGiftCopies(gifts)
    return gifts.flatMap((gift) => {
        const kit = findKit(gift.kitSlug)
        return kit ? [toMyKitGift(gift, kit, sourceTitle(gift), copies.get(gift.id)!)] : []
    })
})
