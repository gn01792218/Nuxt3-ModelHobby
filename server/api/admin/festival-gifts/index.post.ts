import { prisma } from '@/server/utils/prisma'
import { listAdminFestivalGifts, requireValidFestivalGift, rethrowDuplicateSlug, toFestivalGiftData } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'
import { parseFestivalGiftInput } from '~/utils/festivalGift'

// 站長：新增節慶禮；套件要存在、券要是可以發的會員專屬券、網址代碼不能重複（成功後清掉節慶禮橫幅的公開快取）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const input = requireValidInput(parseFestivalGiftInput(await readBody(event)))
    await requireValidFestivalGift(input)
    await prisma.festivalGift.create({ data: toFestivalGiftData(input) }).catch(rethrowDuplicateSlug)
    return await listAdminFestivalGifts()
})
