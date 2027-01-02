<template>
    <!-- 模幣異動清單（我的模幣、站長會員詳細資料共用）；adaptive 時跟著淺色／深色模式（彈窗裡），否則用固定深色底的配色 -->
    <ul class="divide-y text-sm" :class="adaptive ? 'divide-steel-200 dark:divide-steel-800' : 'divide-white/10'">
        <li v-for="log in logs" :key="log.id" class="flex items-center justify-between gap-3 py-2">
            <div class="min-w-0">
                <p :class="adaptive ? '' : 'text-steel-100'">
                    {{ COIN_REASON_LABELS[log.reason] }}<template v-if="log.detail">：{{ log.detail }}</template>
                </p>
                <p class="text-xs" :class="adaptive ? 'text-steel-600 dark:text-steel-300' : 'text-steel-300'">
                    {{ formatOrderTime(log.createdAt) }}
                    <NuxtLink v-if="log.orderNo" :to="orderLink(log.orderNo)" class="underline" :class="adaptive ? 'text-main-700 dark:text-main-300' : ''">訂單 {{ log.orderNo }}</NuxtLink>
                </p>
            </div>
            <CoinAmount class="shrink-0 font-bold" :class="deltaClass(log.delta)" :amount="Math.abs(log.delta)" :prefix="log.delta < 0 ? '−' : '+'" :unit="false" />
        </li>
    </ul>
</template>

<script setup lang="ts">
import type { CoinLogItem } from '~/types/coin'
import { formatOrderTime } from '~/utils/order'
import { COIN_REASON_LABELS } from '~/utils/coin'

const props = withDefaults(defineProps<{
    logs: CoinLogItem[]
    adaptive?: boolean
    orderLink?: (orderNo: string) => string //訂單連結，預設買家訂單頁
}>(), { adaptive: false, orderLink: (orderNo: string) => `/shop/order/${orderNo}` })

function deltaClass(delta: number) {
    if (props.adaptive) return delta < 0 ? 'text-acent-700 dark:text-acent-300' : 'text-olive-700 dark:text-olive-300'
    return delta < 0 ? 'text-acent-300' : 'text-olive-200'
}
</script>
