<template>
    <!-- 站長手動加減會員的模幣（會員詳細資料彈窗裡，跟著淺色／深色模式）：正數加、負數扣，原因必填且會員看得到 -->
    <form class="flex flex-wrap items-end gap-2" @submit.prevent="submit">
        <MyFormGroup label="加減枚數（扣除填負數）" class="w-40">
            <MyInput v-model="delta" type="number" inputmode="numeric" placeholder="例如 50 或 -50" :disabled="submitting" />
        </MyFormGroup>
        <MyFormGroup :label="`原因（會員看得到，${COIN_NOTE_MAX_LENGTH} 字內）`" class="min-w-[12rem] flex-1">
            <MyInput v-model="note" :maxlength="COIN_NOTE_MAX_LENGTH" placeholder="例如：商品瑕疵補償" :disabled="submitting" />
        </MyFormGroup>
        <UButton type="submit" color="primary" variant="outline" label="調整模幣" :loading="submitting" />
        <p v-if="error" class="basis-full text-sm font-bold text-acent-700 dark:text-acent-300" role="alert">{{ error }}</p>
    </form>
</template>

<script setup lang="ts">
import useMemberAPI from '~/composables/api/useMemberAPI'
import type { CoinSummary } from '~/types/coin'
import { COIN_NOTE_MAX_LENGTH, formatCoins, parseCoinAdjustInput } from '~/utils/coin'

const props = defineProps<{ userId: string, balance: number }>()
const emit = defineEmits<{ adjusted: [summary: CoinSummary] }>()
const { adjustMemberCoins } = useMemberAPI()
const { sendToast } = useMyToast()

const delta = ref<number | string>('')
const note = ref('')
const error = ref('')

// 先在前端擋掉格式錯誤與扣超過餘額，server 再以最新餘額檢查一次
const { submitting, submit } = useSubmitting(async () => {
    const parsed = parseCoinAdjustInput({ delta: delta.value === '' ? NaN : Number(delta.value), note: note.value })
    error.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    if (parsed.data.delta < 0 && -parsed.data.delta > props.balance) {
        error.value = `會員只有 ${formatCoins(props.balance)}，不能扣這麼多`
        return
    }
    const summary = await adjustMemberCoins(props.userId, parsed.data.delta, parsed.data.note)
    if (!summary) return
    emit('adjusted', summary)
    delta.value = ''
    note.value = ''
    sendToast({ title: parsed.data.delta > 0 ? `已加 ${formatCoins(parsed.data.delta)}` : `已扣 ${formatCoins(-parsed.data.delta)}`, color: 'green', icon: 'i-heroicons-information-circle' })
})
</script>
