import { prisma } from '@/server/utils/prisma'
import { setNoStore } from '@/server/utils/order'
import { readStoredProgress, requireMyGift, toMyKitGift } from '@/server/utils/digitalKit'
import type { MyKitGiftDetail } from '~/types/digitalKit'
import { numberKitGiftCopies } from '~/utils/digitalKit'

// 收禮者：讀自己的禮物，回傳套件內容與進度；只讀不寫，拆封時間等收禮者真的拆開禮盒才記（POST open）
export default defineEventHandler(async (event): Promise<MyKitGiftDetail> => {
    const { gift, kit } = await requireMyGift(event)
    setNoStore(event)
    //同一盒的其他份：算這份是第幾盒
    const [campaign, siblings] = await prisma.$transaction([
        prisma.digitalKitCampaign.findMany({ where: { id: gift.campaignId ?? -1 }, select: { title: true } }),
        prisma.digitalKitGift.findMany({ where: { userId: gift.userId, kitSlug: gift.kitSlug }, select: { id: true, kitSlug: true, createdAt: true } }),
    ])
    return {
        ...toMyKitGift(gift, kit, campaign[0]?.title ?? null, numberKitGiftCopies(siblings).get(gift.id) ?? { copyNo: 1, copies: 1 }),
        kitDefinition: kit,
        progress: readStoredProgress(gift, kit),
        shareToken: gift.shareToken,
    }
})
