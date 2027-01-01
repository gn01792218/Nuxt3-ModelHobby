import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { giftSourceQueries, readStoredProgress, requireMyGift, toGiftSourceTitles, toMyKitGift } from '@/server/utils/digitalKit'
import type { MyKitGiftDetail } from '~/types/digitalKit'
import { numberKitGiftCopies } from '~/utils/digitalKit'

// 收禮者：讀自己的禮物，回傳套件內容與進度；只讀不寫，拆封時間等收禮者真的拆開禮盒才記（POST open）
export default defineEventHandler(async (event): Promise<MyKitGiftDetail> => {
    const { gift, kit } = await requireMyGift(event)
    setNoStore(event)
    //同一盒的其他份：算這份是第幾盒
    //來源名稱（買就送活動或節慶禮）與同一盒的其他份一起批次查
    const [campaignQuery, festivalQuery] = giftSourceQueries([gift])
    const [campaigns, festivals, siblings] = await prisma.$transaction([
        campaignQuery,
        festivalQuery,
        prisma.digitalKitGift.findMany({ where: { userId: gift.userId, kitSlug: gift.kitSlug }, select: { id: true, kitSlug: true, createdAt: true } }),
    ])
    return {
        ...toMyKitGift(gift, kit, toGiftSourceTitles(campaigns, festivals)(gift), numberKitGiftCopies(siblings).get(gift.id) ?? { copyNo: 1, copies: 1 }),
        kitDefinition: kit,
        progress: readStoredProgress(gift, kit),
        shareToken: gift.shareToken,
    }
})
