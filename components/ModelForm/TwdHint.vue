<template>
    <p v-if="currency !== Currency.TW && amount > 0" class="mt-1 text-xs text-steel-600 dark:text-steel-300">約 {{ formatRoundedTWD(toTWD(currency, amount, 1, exchangeRate)) }}</p>
</template>

<script setup lang="ts">
import { Currency } from '~/types/model'
import { formatRoundedTWD } from '~/utils/currency'

// 表單金額欄位下方的換算台幣提示：外幣且有填金額時才顯示，依填的匯率（留空用預設匯率）即時換算
const props = defineProps<{
    price: number | string | null | undefined
    currency: Currency
    exchangeRate?: number | string | null
}>()

const { toTWD } = useExchange()
const amount = computed(() => Number(props.price) || 0)
</script>
