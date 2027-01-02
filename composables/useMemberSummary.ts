import useMemberAPI from '~/composables/api/useMemberAPI'
import useCouponNotice from '~/composables/useCouponNotice'
import usePokeNotice from '~/composables/usePokeNotice'
import { shouldRefreshMemberSummary } from '~/utils/member'

// 頁首頭像選單的會員摘要：一次請求（GET /api/me/summary）讀暱稱、未拆禮物數、可用優惠券張數、節慶禮提示、洞洞樂剩餘次數，
// 再寫進各自的共用狀態（useMyProfile、useGiftNotice、useCouponNotice、useFestivalGiftNotice、usePokeNotice），其他讀這些狀態的元件（節慶禮橫幅、我的禮物等）照舊運作
// 只在瀏覽器端背景讀取，失敗不跳通知（暱稱退回登入帳號的名稱、紅點不顯示）
export default () => {
    const { user } = useUser()
    const loaded = useState<{ userId: string, at: number } | null>('member-summary-loaded', () => null)
    const { getMySummary } = useMemberAPI()
    const { setProfile, resetIfUserChanged } = useMyProfile()
    const { setGiftNotice, resetGiftNoticeIfUserChanged } = useGiftNotice()
    const { setCouponNotice, resetCouponNoticeIfUserChanged } = useCouponNotice()
    const { resetFestivalGiftNotice, applyFestivalGiftNotice } = useFestivalGiftNotice()
    const { setPokeNotice, resetPokeNoticeIfUserChanged } = usePokeNotice()

    async function fetchSummary(userId: string) {
        loaded.value = { userId, at: Date.now() }
        const result = await getMySummary()
        //讀取期間換了帳號或登出：丟掉這份結果
        if (user.value?.id !== userId) return
        if (result) {
            setProfile(result.profile)
            setGiftNotice(result.unopenedGifts)
            setCouponNotice(result.usableCoupons, result.storeCredit)
            setPokeNotice(result.pokeChances, result.pokePendingPrizes)
        }
        applyFestivalGiftNotice(userId, result?.festivalGifts ?? null)
    }

    // 開頁、登入或換帳號：先清掉上一個帳號的資料與節慶禮提示再讀
    async function loadMemberSummary() {
        resetIfUserChanged()
        resetGiftNoticeIfUserChanged()
        resetCouponNoticeIfUserChanged()
        resetPokeNoticeIfUserChanged()
        resetFestivalGiftNotice()
        loaded.value = null
        const userId = user.value?.id
        if (userId) await fetchSummary(userId)
    }

    // 換頁時：距離上次讀取超過一段時間才重讀，不先清空（畫面不閃）
    async function refreshMemberSummary() {
        const userId = user.value?.id
        if (!userId || !shouldRefreshMemberSummary(loaded.value, userId, Date.now())) return
        await fetchSummary(userId)
    }

    return { loadMemberSummary, refreshMemberSummary }
}
