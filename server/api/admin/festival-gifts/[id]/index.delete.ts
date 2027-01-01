import { prisma } from '@/server/utils/prisma'
import { listAdminFestivalGifts, requireFestivalGift } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除節慶禮（領取紀錄一併刪除；已領走的數位套件與優惠券保留）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const gift = await requireFestivalGift(event)
    await prisma.festivalGift.delete({ where: { id: gift.id } }).catch(error => rethrowNotFound(error, '找不到這個活動，可能已被刪除'))
    return await listAdminFestivalGifts()
})
