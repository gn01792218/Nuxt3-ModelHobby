<template>
    <span>
        <template v-if="parts.length > 1">
            <span class="opacity-80">{{ parts.map(formatRoundedAmount).join(' ＋ ') }} ＝ </span>
        </template>
        <span class="font-bold">{{ formatRoundedTWD(total) }}</span>
    </span>
</template>

<script setup lang="ts">
import type { PurchaseInfo } from '~/types/purchaseInfo'
import { formatRoundedAmount, formatRoundedTWD } from '~/utils/currency'

// 顏色沿用外層文字（彈窗會跟著淺色/深色模式、頁面固定深色底），算式部分只調淡
// 單件成本的拆解（購買單價＋各筆追加金額，換算台幣四捨五入），例如「1,000 ＋ 250 ＋ 150 ＝ NT$ 1,400」；沒有追加金額時只顯示總額
const props = defineProps<{
    source: Pick<PurchaseInfo, 'currency' | 'price' | 'exchangeRate' | 'extraCosts'>
}>()

const { getUnitCostParts, getUnitCostTWD } = useProfit()
const parts = computed(() => getUnitCostParts(props.source))
const total = computed(() => getUnitCostTWD(props.source))
</script>
