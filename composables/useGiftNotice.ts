import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'

// 未拆封禮物數（全站共用一份）：頭像選單的紅點讀這裡；只在瀏覽器端背景讀取，換帳號或登出時清空
// 開頁與換頁時由頭像選單的會員摘要（useMemberSummary）一起讀；我的禮物頁讀到清單、拆開禮物後直接更新或呼叫 loadGiftNotice 單獨重讀
export default () => {
    const { user } = useUser()
    const unopened = useState<number>('gift-unopened', () => 0)
    const unopenedUserId = useState<string | null>('gift-unopened-user', () => null)
    const { getUnopenedGiftCount } = useDigitalKitAPI()

    // 換帳號或登出：上一個帳號的數字先歸零
    function resetGiftNoticeIfUserChanged() {
        if (unopenedUserId.value !== (user.value?.id ?? null)) unopened.value = 0
        if (!user.value) unopenedUserId.value = null
    }

    async function loadGiftNotice() {
        resetGiftNoticeIfUserChanged()
        const userId = user.value?.id
        if (!userId) return
        const result = await getUnopenedGiftCount()
        if (result && user.value?.id === userId) setGiftNotice(result.count)
    }

    function setGiftNotice(count: number) {
        unopened.value = Math.max(0, count)
        unopenedUserId.value = user.value?.id ?? null
    }

    return { unopened, loadGiftNotice, setGiftNotice, resetGiftNoticeIfUserChanged }
}
