import type { PokePendingPrizes } from '~/types/pokeGame'

// 洞洞樂剩餘次數與待寄獎品（全站共用一份）：頭像選單「洞洞樂」「我的禮物」旁的數字、商店與購物車的待寄獎品提示讀這裡；null 代表功能沒開放或還沒讀到
// 開頁與換頁時由頭像選單的會員摘要（useMemberSummary）一起讀；洞洞樂頁戳完直接更新，兩邊數字一致；換帳號或登出時清空
export default () => {
    const { user } = useUser()
    const pokeChances = useState<number | null>('poke-chances', () => null)
    const pokePendingPrizes = useState<PokePendingPrizes | null>('poke-pending-prizes', () => null)
    const pokeChancesUserId = useState<string | null>('poke-chances-user', () => null)

    function resetPokeNoticeIfUserChanged() {
        if (pokeChancesUserId.value !== (user.value?.id ?? null)) {
            pokeChances.value = null
            pokePendingPrizes.value = null
        }
        if (!user.value) pokeChancesUserId.value = null
    }

    function setPokeNotice(value: number | null, pending?: PokePendingPrizes | null) {
        pokeChances.value = value
        if (pending !== undefined) pokePendingPrizes.value = pending
        pokeChancesUserId.value = user.value?.id ?? null
    }

    // 下單後獎品已附到訂單：先清掉提示，不等下一次會員摘要
    function clearPokePendingPrizes() {
        if (pokePendingPrizes.value) pokePendingPrizes.value = { count: 0, nearestRedeemBy: null }
    }

    return { pokeChances, pokePendingPrizes, setPokeNotice, clearPokePendingPrizes, resetPokeNoticeIfUserChanged }
}
