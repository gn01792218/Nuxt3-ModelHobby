import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'

// 未拆封禮物數（全站共用一份）：頭像選單的紅點讀這裡；只在瀏覽器端背景讀取，換帳號或登出時清空
// 我的禮物頁讀到清單、拆開禮物後直接更新，不必再打一次 API
export default () => {
    const { user } = useUser()
    const unopened = useState<number>('gift-unopened', () => 0)
    const unopenedUserId = useState<string | null>('gift-unopened-user', () => null)
    const { getUnopenedGiftCount } = useDigitalKitAPI()

    async function loadGiftNotice() {
        const userId = user.value?.id
        if (!userId) {
            unopened.value = 0
            unopenedUserId.value = null
            return
        }
        if (unopenedUserId.value !== userId) unopened.value = 0
        const result = await getUnopenedGiftCount()
        if (result && user.value?.id === userId) {
            unopened.value = result.count
            unopenedUserId.value = userId
        }
    }

    function setGiftNotice(count: number) {
        unopened.value = Math.max(0, count)
        unopenedUserId.value = user.value?.id ?? null
    }

    return { unopened, loadGiftNotice, setGiftNotice }
}
