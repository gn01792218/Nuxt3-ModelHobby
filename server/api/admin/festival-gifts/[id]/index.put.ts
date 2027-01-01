import { prisma } from '@/server/utils/prisma'
import { listAdminFestivalGifts, requireFestivalGift, requireValidFestivalGift, rethrowDuplicateSlug, toFestivalGiftData } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'
import { parseFestivalGiftInput } from '~/utils/festivalGift'

// 站長：編輯節慶禮；只檢查新加入的套件與券，已領走的禮物不受影響
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const current = await requireFestivalGift(event)
    const input = requireValidInput(parseFestivalGiftInput(await readBody(event)))
    await requireValidFestivalGift(input, current)
    await prisma.festivalGift.update({ where: { id: current.id }, data: toFestivalGiftData(input) })
        .catch(error => (error as { code?: string })?.code === 'P2002' ? rethrowDuplicateSlug(error) : rethrowNotFound(error, '找不到這個活動，可能已被刪除'))
    return await listAdminFestivalGifts()
})
