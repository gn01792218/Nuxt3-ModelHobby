import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { ClaimedFestivalGift, UnclaimedFestivalGift } from '~/types/festivalGift'

// 進行中的節慶禮裡，登入者還沒領的與已經領過的（全站共用一份）：頭像紅點與選單的「領取」項目讀 unclaimed，
// 首頁與商店的橫幅依 claimed 把領過的縮成一行（連到領到的套件）；只在瀏覽器端背景讀取，換帳號或登出時清空
// 換頁時呼叫 refreshFestivalGiftNotice 隔一段時間重讀一次，在別的分頁或裝置領完、活動結束或送完後提示會跟著消失
// 領取頁領完後呼叫 markFestivalGiftClaimed 直接更新，不必再打一次 API
const REFRESH_MS = 60 * 1000

export default () => {
    const { user } = useUser()
    const unclaimed = useState<UnclaimedFestivalGift[]>('festival-gift-unclaimed', () => [])
    const claimed = useState<ClaimedFestivalGift[]>('festival-gift-claimed', () => [])
    const loaded = useState<{ userId: string, at: number } | null>('festival-gift-unclaimed-loaded', () => null)
    // 讀到結果的帳號：橫幅等讀到登入者的領取狀況才決定大小，不會先顯示大橫幅再縮小
    const readyUserId = useState<string | null>('festival-gift-notice-ready', () => null)
    const { getMyFestivalGiftNotice } = useFestivalGiftAPI()

    async function fetchNotice(userId: string) {
        loaded.value = { userId, at: Date.now() }
        const result = await getMyFestivalGiftNotice()
        if (user.value?.id !== userId) return
        if (result) {
            unclaimed.value = result.unclaimed
            claimed.value = result.claimed
        }
        //讀取失敗也當成讀完（照未領取顯示大橫幅），不讓橫幅一直不出現
        readyUserId.value = userId
    }

    // 換帳號、登入或登出：先清空再讀
    async function loadFestivalGiftNotice() {
        const userId = user.value?.id
        unclaimed.value = []
        claimed.value = []
        loaded.value = null
        readyUserId.value = null
        if (userId) await fetchNotice(userId)
    }

    // 換頁時：距離上次讀取超過一段時間才重讀，不先清空（畫面不閃）
    async function refreshFestivalGiftNotice() {
        const userId = user.value?.id
        if (!userId || loaded.value?.userId !== userId || Date.now() - loaded.value.at < REFRESH_MS) return
        await fetchNotice(userId)
    }

    function markFestivalGiftClaimed(slug: string, result: Pick<ClaimedFestivalGift, 'kitGiftIds' | 'kitSlugs'>) {
        unclaimed.value = unclaimed.value.filter(item => item.slug !== slug)
        claimed.value = [...claimed.value.filter(item => item.slug !== slug), { slug, kitGiftIds: result.kitGiftIds, kitSlugs: result.kitSlugs }]
    }

    // 未登入不用等；登入者等讀到自己的領取狀況
    const festivalGiftNoticeReady = computed(() => !user.value || readyUserId.value === user.value.id)

    return { unclaimedFestivalGifts: unclaimed, claimedFestivalGifts: claimed, festivalGiftNoticeReady, loadFestivalGiftNotice, refreshFestivalGiftNotice, markFestivalGiftClaimed }
}
