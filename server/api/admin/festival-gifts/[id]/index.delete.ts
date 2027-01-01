import { prisma } from '@/server/utils/prisma'
import { listAdminFestivalGifts, requireFestivalGift } from '@/server/utils/festivalGift'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除節慶禮，只限還沒有人領過的活動；有人領過就只能停用，保留領取紀錄（擋掉刪掉再用同一個網址重建後重複領取，也保留誰領過的紀錄）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const gift = await requireFestivalGift(event)
    //「沒有領取紀錄」跟刪除放在同一個條件裡，檢查後剛好有人領取也不會被刪掉
    const { count } = await prisma.festivalGift.deleteMany({ where: { id: gift.id, claims: { none: {} } } })
    if (!count) throw createError({ statusCode: 409, message: '這個活動已經有人領過，不能刪除，請改用停用' })
    return await listAdminFestivalGifts()
})
