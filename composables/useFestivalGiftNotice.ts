import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { UnclaimedFestivalGift } from '~/types/festivalGift'

// 進行中、登入者還沒領的節慶禮（全站共用一份）：頭像紅點與選單的「領取」項目讀這裡；只在瀏覽器端背景讀取，換帳號或登出時清空
// 領取頁領完後呼叫 markFestivalGiftClaimed 直接拿掉，不必再打一次 API
export default () => {
    const { user } = useUser()
    const unclaimed = useState<UnclaimedFestivalGift[]>('festival-gift-unclaimed', () => [])
    const { getUnclaimedFestivalGifts } = useFestivalGiftAPI()

    async function loadFestivalGiftNotice() {
        const userId = user.value?.id
        unclaimed.value = []
        if (!userId) return
        const result = await getUnclaimedFestivalGifts()
        if (result && user.value?.id === userId) unclaimed.value = result
    }

    function markFestivalGiftClaimed(slug: string) {
        unclaimed.value = unclaimed.value.filter(item => item.slug !== slug)
    }

    return { unclaimedFestivalGifts: unclaimed, loadFestivalGiftNotice, markFestivalGiftClaimed }
}
