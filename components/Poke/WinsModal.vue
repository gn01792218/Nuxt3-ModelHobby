<template>
    <UModal :model-value="!!board" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="洞洞樂中獎名單" @update:model-value="value => { if (!value) emit('close') }">
        <ModalLayout v-if="board" :title="`${board.name}・中獎名單`" :subtitle="`會員看到：${board.title}`" icon="i-heroicons-trophy" @close="emit('close')">
            <div v-if="wins?.length" class="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label="篩選">
                <ToggleChip tone="adaptive" role="radio" :active="!todoOnly" :aria-checked="!todoOnly" @click="todoOnly = false">全部 {{ wins.length }}</ToggleChip>
                <ToggleChip tone="adaptive" role="radio" :active="todoOnly" :aria-checked="todoOnly" @click="todoOnly = true">待處理 {{ todoCount }}</ToggleChip>
            </div>
            <p v-if="!wins" class="py-6 text-center text-sm text-steel-600 dark:text-steel-300" role="status">{{ loadFailed ? '載入失敗，請關閉後再試一次' : '載入中…' }}</p>
            <p v-else-if="!shown.length" class="text-sm text-steel-600 dark:text-steel-300">{{ todoOnly ? '沒有待處理的中獎。' : '還沒有人戳中獎品。' }}</p>
            <ul v-else class="divide-y divide-steel-200 text-sm dark:divide-steel-700">
                <li v-for="win in shown" :key="win.holeId" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <div class="min-w-0 flex-1">
                        <p class="font-bold text-steel-800 dark:text-steel-100">{{ win.tier }}・{{ win.prizeName }}<span class="ml-1 text-xs font-normal text-steel-600 dark:text-steel-300">（{{ POKE_PRIZE_TYPE_LABELS[win.type] }}，{{ win.position < 0 ? '最後一洞獎' : `第 ${win.position + 1} 洞` }}）</span></p>
                        <TruncateText :text="win.nickname ? `${win.nickname}（${win.email}）` : win.email" class="text-steel-700 dark:text-steel-200" />
                        <p class="text-xs text-steel-600 dark:text-steel-300">{{ formatOrderTime(win.pokedAt) }} 戳中<template v-if="win.resolvedAt">・{{ formatOrderTime(win.resolvedAt) }} {{ POKE_WIN_STATUS_LABELS[win.status] }}</template></p>
                        <p v-if="win.orderNo || win.redeemBy" class="text-xs text-steel-600 dark:text-steel-300">
                            <template v-if="win.orderNo">附在訂單 {{ win.orderNo }}</template><template v-if="win.orderNo && win.redeemBy">・</template><template v-if="win.redeemBy">兌換期限 {{ formatPokeRedeemDate(win.redeemBy) }}</template>
                        </p>
                        <p v-if="win.issue" class="text-xs font-bold text-acent-700 dark:text-acent-300">{{ win.issue }}</p>
                    </div>
                    <span class="rounded px-2 py-0.5 text-xs font-bold" :class="isPokeWinTodo(win.status) ? 'bg-ochre-200 text-ochre-950' : 'bg-steel-200 text-steel-800 dark:bg-steel-700 dark:text-steel-100'">{{ POKE_WIN_STATUS_LABELS[win.status] }}</span>
                    <UButton v-if="canResolvePokeWin(win.status)" size="xs" :color="isPokeWinTodo(win.status) ? 'primary' : 'gray'" :label="win.status === 'issue' ? '標記已處理' : '另外寄出了'" :loading="resolving === win.holeId" @click="resolve(win.holeId)" />
                </li>
            </ul>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import type { AdminPokeBoard, AdminPokeWin } from '~/types/pokeGame'
import { formatOrderTime } from '~/utils/order'
import { canResolvePokeWin, formatPokeRedeemDate, isPokeWinTodo, POKE_PRIZE_TYPE_LABELS, POKE_WIN_STATUS_LABELS } from '~/utils/pokeGame'

// 站長：一盤的中獎名單（含會員 Email，只給站長看）；實體獎品平常隨買家下一筆訂單出貨自動標成已寄出，另外寄出時才在這裡標記，自動發獎失敗處理完也在這裡標記
const props = defineProps<{ board: AdminPokeBoard | null }>()
const emit = defineEmits<{ close: [], changed: [] }>()
const { getPokeWins, resolvePokeWin } = usePokeGameAPI()
const wins = ref<AdminPokeWin[] | null>(null)
const loadFailed = ref(false)
const todoOnly = ref(false)
const todoCount = computed(() => wins.value?.filter(win => isPokeWinTodo(win.status)).length ?? 0)
const shown = computed(() => (wins.value ?? []).filter(win => !todoOnly.value || isPokeWinTodo(win.status)))

watch(() => props.board?.id, async (id) => {
    wins.value = null
    loadFailed.value = false
    if (!id) return
    todoOnly.value = (props.board?.todoCount ?? 0) > 0
    const result = await getPokeWins(id)
    if (props.board?.id !== id) return
    wins.value = result
    loadFailed.value = !result
})

const resolving = ref<number | null>(null)
async function resolve(holeId: number) {
    resolving.value = holeId
    const result = await resolvePokeWin(holeId)
    resolving.value = null
    if (!result) return
    wins.value = result
    emit('changed')
}
</script>
