import type { ClaimedFestivalGift, MyFestivalGiftNotice, UnclaimedFestivalGift } from '~/types/festivalGift'

// 進行中的節慶禮裡，登入者還沒領的與已經領過的（全站共用一份）：頭像紅點與選單的「領取」項目讀 unclaimed，
// 首頁與商店的橫幅依 claimed 把領過的縮成一行（連到領到的套件）；只在瀏覽器端背景讀取，換帳號或登出時清空
// 資料由頭像選單的會員摘要（useMemberSummary，一次請求連暱稱、未拆禮物數一起讀）寫進來；換頁時隔一段時間重讀，在別的分頁或裝置領完、活動結束或送完後提示會跟著消失
// 領取頁領完後呼叫 markFestivalGiftClaimed 直接更新，不必再打一次 API
export default () => {
    const { user } = useUser()
    const unclaimed = useState<UnclaimedFestivalGift[]>('festival-gift-unclaimed', () => [])
    const claimed = useState<ClaimedFestivalGift[]>('festival-gift-claimed', () => [])
    // 讀到結果的帳號：橫幅等讀到登入者的領取狀況才決定大小，不會先顯示大橫幅再縮小
    const readyUserId = useState<string | null>('festival-gift-notice-ready', () => null)

    // 換帳號、登入或登出：讀之前先清空
    function resetFestivalGiftNotice() {
        unclaimed.value = []
        claimed.value = []
        readyUserId.value = null
    }

    // 寫入 userId 這個帳號讀到的結果（呼叫端已確認登入者沒換人）；讀取失敗傳 null：保留原本的內容，但也當成讀完（照未領取顯示大橫幅），不讓橫幅一直不出現
    function applyFestivalGiftNotice(userId: string, result: MyFestivalGiftNotice | null) {
        if (result) {
            unclaimed.value = result.unclaimed
            claimed.value = result.claimed
        }
        readyUserId.value = userId
    }

    function markFestivalGiftClaimed(slug: string, result: Pick<ClaimedFestivalGift, 'kitGiftIds' | 'kitSlugs'>) {
        unclaimed.value = unclaimed.value.filter(item => item.slug !== slug)
        claimed.value = [...claimed.value.filter(item => item.slug !== slug), { slug, kitGiftIds: result.kitGiftIds, kitSlugs: result.kitSlugs }]
    }

    // 未登入不用等；登入者等讀到自己的領取狀況
    const festivalGiftNoticeReady = computed(() => !user.value || readyUserId.value === user.value.id)

    return { unclaimedFestivalGifts: unclaimed, claimedFestivalGifts: claimed, festivalGiftNoticeReady, resetFestivalGiftNotice, applyFestivalGiftNotice, markFestivalGiftClaimed }
}
