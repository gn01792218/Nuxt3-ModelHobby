import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { UnclaimedFestivalGift } from '~/types/festivalGift'

// 進行中、登入者還沒領的節慶禮（全站共用一份）：頭像紅點與選單的「領取」項目讀這裡；只在瀏覽器端背景讀取，換帳號或登出時清空
// 換頁時呼叫 refreshFestivalGiftNotice 隔一段時間重讀一次，在別的分頁或裝置領完、活動結束或送完後提示會跟著消失
// 領取頁領完後呼叫 markFestivalGiftClaimed 直接拿掉，不必再打一次 API
const REFRESH_MS = 60 * 1000

export default () => {
    const { user } = useUser()
    const unclaimed = useState<UnclaimedFestivalGift[]>('festival-gift-unclaimed', () => [])
    const loaded = useState<{ userId: string, at: number } | null>('festival-gift-unclaimed-loaded', () => null)
    const { getUnclaimedFestivalGifts } = useFestivalGiftAPI()

    async function fetchUnclaimed(userId: string) {
        loaded.value = { userId, at: Date.now() }
        const result = await getUnclaimedFestivalGifts()
        if (result && user.value?.id === userId) unclaimed.value = result
    }

    // 換帳號、登入或登出：先清空再讀
    async function loadFestivalGiftNotice() {
        const userId = user.value?.id
        unclaimed.value = []
        loaded.value = null
        if (userId) await fetchUnclaimed(userId)
    }

    // 換頁時：距離上次讀取超過一段時間才重讀，不先清空（畫面不閃）
    async function refreshFestivalGiftNotice() {
        const userId = user.value?.id
        if (!userId || loaded.value?.userId !== userId || Date.now() - loaded.value.at < REFRESH_MS) return
        await fetchUnclaimed(userId)
    }

    function markFestivalGiftClaimed(slug: string) {
        unclaimed.value = unclaimed.value.filter(item => item.slug !== slug)
    }

    return { unclaimedFestivalGifts: unclaimed, loadFestivalGiftNotice, refreshFestivalGiftNotice, markFestivalGiftClaimed }
}
