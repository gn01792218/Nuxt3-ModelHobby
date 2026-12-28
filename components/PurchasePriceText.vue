<template>
    <span>
        <span class="font-bold">{{ formatCurrencyPrice(price, currency) }}</span>
        <span v-if="currency !== Currency.TW" class="block text-xs text-steel-300">約 {{ formatRoundedTWD(toTWD(currency, price, 1, exchangeRate)) }}</span>
    </span>
</template>

<script setup lang="ts">
import { Currency } from '~/types/model'
import { formatCurrencyPrice, formatRoundedTWD } from '~/utils/currency'

// 後台購買金額（購買單價、追加金額）：顯示原幣金額，外幣時下方加一行換算台幣（依自訂匯率，留空用預設匯率）
defineProps<{
    price: number
    currency: Currency
    exchangeRate?: number | null
}>()

const { toTWD } = useExchange()
</script>
