import usePokeGameAPI from '~/composables/api/usePokeGameAPI'

// 主選單洞洞樂的紅點（開放中的盤快戳完了而且大獎還在，isPokeNavDotOn；所有訪客都看得到）：全站共用一份狀態
// 頁首在瀏覽器端開頁與換頁時讀（距離上次超過 POKE_NAV_DOT_REFRESH_MS 才重讀，API 走 CDN 快取）；洞洞樂頁讀到盤面時直接更新
const POKE_NAV_DOT_REFRESH_MS = 5 * 60 * 1000

export default () => {
    const pokeAlmostDone = useState('poke-almost-done', () => false)
    const loadedAt = useState('poke-almost-done-at', () => 0)
    const { siteSettings } = useSiteSettings()

    async function refreshPokeNavDot() {
        if (!import.meta.client || !siteSettings.value.pokeGameEnabled) return
        if (Date.now() - loadedAt.value < POKE_NAV_DOT_REFRESH_MS) return
        loadedAt.value = Date.now()
        const status = await usePokeGameAPI().getPokeNavStatus()
        if (status) pokeAlmostDone.value = status.almostDone
    }

    function setPokeAlmostDone(value: boolean) {
        pokeAlmostDone.value = value
        loadedAt.value = Date.now()
    }

    return { pokeAlmostDone, refreshPokeNavDot, setPokeAlmostDone }
}
