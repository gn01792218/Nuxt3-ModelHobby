<template>
    <!-- 模幣數量：圖示＋枚數（＋「模幣」字樣）；全站顯示模幣數量都用這個，報讀為「N 模幣」 -->
    <span class="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
        <CoinIcon />
        <span>{{ prefix }}{{ amount.toLocaleString('en-US') }}<template v-if="unit"> {{ COIN_NAME }}</template></span>
    </span>
</template>

<script setup lang="ts">
import { COIN_NAME } from '~/utils/coin'

withDefaults(defineProps<{
    amount: number
    prefix?: string //例如「+」「−」「回饋 」
    unit?: boolean //數字後面加「模幣」字樣
}>(), { prefix: '', unit: true })
</script>
