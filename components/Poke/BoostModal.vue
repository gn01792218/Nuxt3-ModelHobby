<template>
    <!-- 站長：開盤後加碼一個獎項，server 用亂數放進還沒戳開的銘謝惠顧洞（站長也不知道在哪），前台獎品表標「加碼！」並在跑馬燈宣傳 -->
    <FormModal
        :model-value="!!board"
        title="加碼獎品"
        :subtitle="board?.name"
        icon="i-heroicons-sparkles"
        size="lg"
        submit-label="加碼"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @update:model-value="value => { if (!value) emit('close') }"
        @submit="submit"
    >
        <div v-if="board" class="space-y-3">
            <p class="text-sm text-steel-700 dark:text-steel-200">
                目前還有 <strong>{{ missLeft }}</strong> 個沒戳開的銘謝惠顧洞，加碼的獎品會隨機放進其中幾個，數量不能超過這個數字。加碼後不能收回，會員馬上就會看到。
            </p>
            <p v-if="!choices" class="text-sm text-steel-600 dark:text-steel-300" role="status">{{ choicesFailed ? '讀取套件與優惠券失敗，請關閉後再試一次' : '讀取中…' }}</p>
            <PokePrizeFields v-model="prize" label="加碼獎項" :choices="choices" tier-placeholder="加碼獎" />
        </div>
    </FormModal>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import type { AdminPokeBoard, PokeChoices } from '~/types/pokeGame'
import { countPokeUnopenedMisses, parsePokeBoostInput } from '~/utils/pokeGame'
import { createPokePrizeForm, toPokePrizePayload } from '~/utils/pokePrizeForm'

const props = defineProps<{ board: AdminPokeBoard | null }>()
const emit = defineEmits<{ close: [], saved: [boards: AdminPokeBoard[]] }>()
const { getPokeChoices, boostPokeBoard } = usePokeGameAPI()
const { sendToast } = useMyToast()

const prize = ref(createPokePrizeForm({ tier: '加碼獎' }))
const { isDirty, markClean } = useFormDirty(() => prize.value)
const formError = ref('')
const missLeft = computed(() => props.board ? countPokeUnopenedMisses(props.board) : 0)
const choices = ref<PokeChoices | null>(null)
const choicesFailed = ref(false)

watch(() => props.board?.id, async (id) => {
    if (!id) return
    prize.value = createPokePrizeForm({ tier: '加碼獎' })
    formError.value = ''
    markClean()
    choices.value = null
    choicesFailed.value = false
    const result = await getPokeChoices()
    choices.value = result
    choicesFailed.value = !result
})

const { submitting, submit } = useSubmitting(save)
async function save() {
    const board = props.board
    if (!board) return
    const check = parsePokeBoostInput(toPokePrizePayload(prize.value))
    formError.value = check.error ?? ''
    if (check.error !== undefined) return
    if (check.data.quantity > missLeft.value) {
        formError.value = `只剩 ${missLeft.value} 個銘謝惠顧的洞，加碼數量不能超過`
        return
    }
    const saved = await boostPokeBoard(board.id, check.data)
    if (!saved) return
    markClean()
    emit('saved', saved)
    sendToast({ title: '已加碼', color: 'green', icon: 'i-heroicons-information-circle' })
    emit('close')
}
</script>
