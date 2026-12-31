import { setNoStore } from '@/server/utils/order'
import { findCampaignTitles, readStoredProgress, requireMyGift, toMyKitGift } from '@/server/utils/digitalKit'
import type { MyKitGiftDetail } from '~/types/digitalKit'

// 收禮者：讀自己的禮物，回傳套件內容與進度；只讀不寫，拆封時間等收禮者真的拆開禮盒才記（POST open）
export default defineEventHandler(async (event): Promise<MyKitGiftDetail> => {
    const { gift, kit } = await requireMyGift(event)
    setNoStore(event)
    const titles = await findCampaignTitles([gift.campaignId])
    return {
        ...toMyKitGift(gift, kit, gift.campaignId ? titles.get(gift.campaignId) ?? null : null),
        kitDefinition: kit,
        progress: readStoredProgress(gift, kit),
        shareToken: gift.shareToken,
    }
})
