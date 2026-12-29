<template>
    <span>
        <template v-if="feeTWD > 0">
            <span class="opacity-80">賣出 {{ formatRoundedAmount(grossTWD) }} − 手續費 {{ formatRoundedAmount(feeTWD) }} ＝ </span>
            <span>實收 </span>
        </template>
        <span class="font-bold">{{ formatRoundedTWD(grossTWD - feeTWD) }}</span>
    </span>
</template>

<script setup lang="ts">
import type { PurchaseInfo } from '~/types/purchaseInfo'
import { formatRoundedAmount, formatRoundedTWD } from '~/utils/currency'

// 顏色沿用外層文字（彈窗會跟著淺色/深色模式、頁面固定深色底），算式部分只調淡
// 賣出實收的拆解（賣出總額 − 手續費，換算台幣四捨五入），例如「賣出 2,400 − 手續費 240 ＝ 實收 NT$ 2,160」；沒有手續費時只顯示總額
// quantity：賣出件數（賣出價是單價，乘上件數為總額；手續費是整筆總額）
const props = defineProps<{
    source: Pick<PurchaseInfo, 'sellingPrice' | 'sellingCurrency' | 'sellingExchangeRate' | 'sellingFees'>
    quantity: number
}>()

const { toTWD } = useExchange()
const { getSellingFeeTWD } = useProfit()
const grossTWD = computed(() => toTWD(props.source.sellingCurrency, Number(props.source.sellingPrice) || 0, props.quantity, props.source.sellingExchangeRate) ?? 0)
const feeTWD = computed(() => getSellingFeeTWD(props.source))
</script>
