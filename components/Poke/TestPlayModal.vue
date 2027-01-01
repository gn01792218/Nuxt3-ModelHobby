<template>
    <!-- 站長試玩：用同一個盤面元件，在瀏覽器裡依目前的獎項隨機排一盤，不寫資料庫、不扣次數、不發獎，可以無限重來 -->
    <UModal :model-value="!!board" fullscreen aria-label="洞洞樂試玩" @update:model-value="value => { if (!value) emit('close') }">
        <div v-if="board" class="flex h-full flex-col bg-steel-950">
            <div class="flex flex-wrap items-center gap-2 border-b border-steel-800 px-4 py-3">
                <p class="flex-1 text-sm font-bold text-steel-50">試玩：{{ board.name }}<span class="ml-2 rounded bg-ochre-300 px-2 py-0.5 text-xs text-ochre-950">不會發獎</span></p>
                <UButton color="gray" variant="soft" icon="i-heroicons-arrow-path" label="重新排一盤" @click="reset" />
                <UButton color="gray" variant="ghost" icon="i-heroicons-x-mark" aria-label="關閉試玩" @click="emit('close')" />
            </div>
            <div class="flex-1 overflow-y-auto p-3 sm:p-6">
                <div class="mx-auto max-w-3xl">
                    <PokeBoard
                        :title="board.title"
                        :description="board.description"
                        :poster-src="board.posterUrl ? toSiteImageSrc(board.posterUrl) : ''"
                        :prizes="prizes"
                        :hole-count="board.holeCount"
                        :opened="opened"
                        :recent-wins="recentWins"
                        :status="opened.length >= board.holeCount ? 'closed' : 'open'"
                        interactive
                        :hint="`試玩中，已戳 ${opened.length} 洞`"
                        :just-opened="justOpened"
                        @poke="poke"
                    >
                        <template #toolbar><PokeSoundToggle /></template>
                    </PokeBoard>
                </div>
            </div>
        </div>
        <PokeRevealModal :result="reveal" test :can-continue="!!board && opened.length < board.holeCount" @close="reveal = null" />
    </UModal>
</template>

<script setup lang="ts">
import type { AdminPokeBoard, PokeOpenedHole, PokeResult } from '~/types/pokeGame'
import { buildPokeLayout, getInitialPokeWinStatus, POKE_LAST_HOLE_POSITION, POKE_RECENT_WINS_MAX, toPublicPokePrizes } from '~/utils/pokeGame'

const props = defineProps<{ board: AdminPokeBoard | null }>()
const emit = defineEmits<{ close: [] }>()
const { toSiteImageSrc } = useSiteSettings()

// 試玩不影響正式盤，亂數用瀏覽器的 Math.random 就好
const layout = ref<(number | null)[]>([])
const opened = ref<PokeOpenedHole[]>([])
const justOpened = ref<number | null>(null)
const reveal = ref<Pick<PokeResult, 'prize' | 'status' | 'kitGiftId' | 'lastPrize'> | null>(null)
//最後一洞獎：戳開最後一洞時記成虛擬洞，只算進剩餘數量
const lastOpened = ref<PokeOpenedHole[]>([])
const prizes = computed(() => toPublicPokePrizes(props.board?.prizes ?? [], [...opened.value, ...lastOpened.value]))
//最近開出：戳開的順序倒過來，只留有獎的
const recentWins = computed(() => [...opened.value, ...lastOpened.value].map(hole => hole.prizeId).filter((id): id is number => id !== null).reverse().slice(0, POKE_RECENT_WINS_MAX))
const { playPokeSound, playResultSound } = usePokeSound()
const RESULT_SOUND_DELAY_MS = 250

function reset() {
    const board = props.board
    if (!board) return
    layout.value = buildPokeLayout(board.prizes.filter(prize => !prize.isLastHole), board.holeCount, max => Math.floor(Math.random() * max))
    opened.value = []
    lastOpened.value = []
    justOpened.value = null
    reveal.value = null
}
watch(() => props.board, reset, { immediate: true })

function poke(position: number) {
    if (opened.value.some(hole => hole.position === position)) return
    const prizeId = layout.value[position] ?? null
    opened.value = [...opened.value, { position, prizeId }]
    justOpened.value = position
    playPokeSound()
    setTimeout(() => playResultSound(prizeId !== null || lastOpened.value.length > 0), RESULT_SOUND_DELAY_MS)
    const lastId = props.board && opened.value.length >= props.board.holeCount ? props.board.prizes.find(item => item.isLastHole)?.id ?? null : null
    if (lastId !== null) lastOpened.value = [{ position: POKE_LAST_HOLE_POSITION, prizeId: lastId }]
    const prize = prizes.value.find(item => item.id === prizeId) ?? null
    const last = prizes.value.find(item => item.id === lastId) ?? null
    reveal.value = {
        prize, status: prize ? getInitialPokeWinStatus(prize.type) : null, kitGiftId: null,
        lastPrize: last ? { prize: last, status: getInitialPokeWinStatus(last.type), kitGiftId: null } : null,
    }
}
</script>
