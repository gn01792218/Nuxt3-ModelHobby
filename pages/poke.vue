<template>
    <main class="mx-auto max-w-3xl space-y-4">
        <template v-if="board">
            <PokeBoard
                :title="board.title"
                :description="board.description"
                :poster-src="board.posterUrl ? toSiteImageSrc(board.posterUrl) : ''"
                :prizes="board.prizes"
                :hole-count="board.holeCount"
                :opened="board.opened"
                :recent-wins="board.recentWins"
                :status="board.status"
                :interactive="board.status === 'open'"
                :hint="hint"
                :poking-position="pokingPosition"
                :just-opened="justOpened"
                @poke="poke"
            >
                <template #toolbar><PokeSoundToggle /></template>
            </PokeBoard>

            <!-- 怎麼玩、次數怎麼來 -->
            <section class="space-y-2 rounded-2xl bg-earth-900/80 p-4 text-sm text-earth-100 ring-1 ring-earth-700">
                <h2 class="font-bold text-ochre-200">怎麼玩</h2>
                <ul class="list-disc space-y-1 pl-5">
                    <li>每戳一個洞用掉 1 次機會，戳開就知道中了什麼；所有人一起戳同一盤，獎品被戳走就沒了。</li>
                    <li v-if="pageData?.spendPerChance">訂單商品金額（扣掉優惠、不含運費）每滿 {{ pageData.spendPerChance.toLocaleString() }} 元，站長確認入帳後送 1 次機會，次數不會過期。</li>
                    <li v-if="board.perUserLimit">這一盤每人最多戳 {{ board.perUserLimit }} 洞，留點機會給大家。</li>
                    <li>優惠券戳中就放進「優惠券與購物金」，下次結帳就能用；數位套件直接送到帳號。</li>
                    <li>實體獎品會自動附到你下一筆需要寄送或面交的訂單一起寄出（有兌換期限的要在期限內下單）；自己取消訂單或逾期未付款，附上的獎品會作廢。進度在<NuxtLink to="/User/Gifts" class="font-bold text-ochre-200 underline">我的禮物</NuxtLink>查看。</li>
                </ul>
                <div class="flex flex-wrap items-center gap-3 pt-1">
                    <UButton v-if="!user" :to="getLoginRoute(route.fullPath)" color="primary" label="登入後開始戳" />
                    <UButton v-else-if="myStatus && myStatus.balance < 1 && pageData?.spendPerChance" to="/shop" color="primary" variant="soft" icon="i-heroicons-shopping-bag" label="去商店逛逛" />
                </div>
            </section>
        </template>

        <div v-else-if="pending && !pageData" class="space-y-3" role="status" aria-label="載入中">
            <USkeleton class="aspect-[12/5] w-full rounded-2xl" />
            <USkeleton class="h-64 w-full rounded-2xl" />
        </div>
        <div v-else-if="error && error.statusCode !== 404" class="py-20 text-center text-steel-300">
            <p class="mb-4">載入失敗，請稍後再試。</p>
            <UButton color="primary" label="重新載入" @click="refresh()" />
        </div>
        <div v-else class="py-20 text-center text-steel-300">
            <p class="mb-2 text-lg font-bold text-steel-100">洞洞樂目前沒有開放</p>
            <p class="mb-4 text-sm">下一盤準備好就會公告，敬請期待！</p>
            <div class="flex flex-wrap justify-center gap-2">
                <UButton to="/" color="primary" label="回首頁" />
                <UButton v-if="isOwner" to="/User/MyModel/PokeGame" color="gray" variant="soft" label="到後台設定與試玩" />
            </div>
        </div>

        <PokeRevealModal :result="reveal" :can-continue="!!reveal && !blocker && board?.status === 'open'" @close="reveal = null" />
    </main>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import usePokeNotice from '~/composables/usePokeNotice'
import type { MyPokeStatus, PokeResult } from '~/types/pokeGame'
import { getPokeBlocker, isPokeNavDotOn } from '~/utils/pokeGame'
import { getLoginRoute } from '~/utils/safeRedirect'

// 洞洞樂頁（公開，SSR）：盤面由 server 給（只有已戳開的洞），戳洞要登入、Email 已驗證、有次數；功能沒開放或沒有盤面時回 404
const route = useRoute()
const { user } = useUser()
const { isOwner } = useOwner()
const { toSiteImageSrc } = useSiteSettings()
const { sendToast } = useMyToast()
const { usePokePage, getPokePage, getMyPokeStatus, pokeHole } = usePokeGameAPI()
const { setPokeNotice } = usePokeNotice()

const pageFetch = usePokePage()
const { data: pageData, pending, error, refresh } = pageFetch
if (import.meta.server) {
    await pageFetch
    if (!pageData.value?.board) setResponseStatus(useRequestEvent()!, 404)
}
const board = computed(() => pageData.value?.board ?? null)
const pokingPosition = ref<number | null>(null)
const justOpened = ref<number | null>(null)
const { playPokeSound, playResultSound } = usePokeSound()

// 即時更新：別人戳開洞、站長開盤或結束時重讀盤面（自己正在戳時略過，戳完會直接拿到最新盤面）
async function refreshBoard() {
    if (pokingPosition.value !== null) return
    const latest = await getPokePage()
    if (!latest || pokingPosition.value !== null) return
    //同一盤只會越戳越多：讀到比畫面上還舊的盤面（快取交錯）就不採用
    const current = board.value
    if (current && latest.board?.id === current.id && latest.board.status === current.status && latest.board.opened.length < current.opened.length) return
    pageData.value = latest
}
usePokeRealtime(refreshBoard)

// 主選單紅點跟著這一頁讀到的盤面更新
const { setPokeAlmostDone } = usePokeNavDot()
watch(board, (value) => {
    if (import.meta.client) setPokeAlmostDone(isPokeNavDotOn(value ?? null))
}, { immediate: true })

// 登入者的次數與這一盤戳了幾洞：只在瀏覽器端讀，換帳號或換盤時重讀
const myStatus = ref<MyPokeStatus | null>(null)
async function loadMyStatus() {
    const userId = user.value?.id
    const boardId = board.value?.id ?? null
    if (!userId || !import.meta.client) return
    const result = await getMyPokeStatus(boardId)
    if (user.value?.id !== userId) return
    myStatus.value = result
    if (result) setPokeNotice(result.balance)
}
watch([() => user.value?.id, () => board.value?.id], () => {
    myStatus.value = null
    void loadMyStatus()
}, { immediate: true })

const blocker = computed(() => myStatus.value && board.value ? getPokeBlocker(myStatus.value, board.value.perUserLimit) : null)
const hint = computed(() => {
    if (!user.value) return '登入後就能戳'
    if (!myStatus.value) return null
    if (blocker.value) return blocker.value
    const limitLeft = board.value?.perUserLimit ? board.value.perUserLimit - myStatus.value.pokedOnBoard : null
    return `你還可以戳 ${limitLeft !== null ? Math.min(limitLeft, myStatus.value.balance) : myStatus.value.balance} 次，挑一個洞吧！`
})

const reveal = ref<Pick<PokeResult, 'prize' | 'status' | 'kitGiftId' | 'lastPrize'> | null>(null)

// 點洞：未登入帶去登入、不能戳先說明原因，不送出請求
async function poke(position: number) {
    if (pokingPosition.value !== null || !board.value) return
    if (!user.value) {
        await navigateTo(getLoginRoute(route.fullPath))
        return
    }
    if (!myStatus.value) return
    if (blocker.value) {
        sendToast({ title: blocker.value, color: 'ochre', icon: 'i-heroicons-information-circle' })
        return
    }
    pokingPosition.value = position
    playPokeSound()
    let conflict = false
    const result = await pokeHole(position, (statusCode) => { conflict = statusCode === 409 })
    pokingPosition.value = null
    if (!result) {
        //洞被搶先、這一盤剛結束或次數不夠：重讀盤面與次數
        if (conflict) {
            const latest = await getPokePage()
            if (latest) pageData.value = latest
            await loadMyStatus()
        }
        return
    }
    pageData.value = { spendPerChance: pageData.value?.spendPerChance ?? null, board: result.board }
    myStatus.value = { ...myStatus.value, balance: result.balance, pokedOnBoard: myStatus.value.pokedOnBoard + 1 }
    setPokeNotice(result.balance)
    justOpened.value = position
    playResultSound(!!result.prize || !!result.lastPrize)
    reveal.value = { prize: result.prize, status: result.status, kitGiftId: result.kitGiftId, lastPrize: result.lastPrize }
}

usePageSeo(() => ({
    title: board.value?.title ? `洞洞樂：${board.value.title}` : '洞洞樂',
    description: board.value ? `一起來戳洞洞樂！共 ${board.value.holeCount} 洞，${board.value.prizes.map(prize => `${prize.tier}${prize.name}`).slice(0, 3).join('、')}等你拿。` : undefined,
    image: board.value?.posterUrl ? toSiteImageSrc(board.value.posterUrl) : undefined,
}))
</script>
