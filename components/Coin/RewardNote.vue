<template>
    <!-- 這筆訂單的模幣回饋（結帳頁、購物車、訂單頁）：完成前顯示會送多少與「確認收貨後入帳」，完成後顯示已入帳；沒有回饋或訂單已取消／退款時不顯示 -->
    <p v-if="total > 0 && !voided" class="flex items-start gap-1.5 rounded-lg bg-ochre-950/60 px-3 py-2 text-sm text-ochre-100 ring-1 ring-ochre-700/60">
        <CoinIcon class="mt-0.5" />
        <span>
            <template v-if="awarded">這筆訂單已回饋 <strong class="text-ochre-200">{{ formatCoins(total) }}</strong>。</template>
            <template v-else>{{ estimate ? '預計' : '' }}訂單完成（確認收貨）後回饋 <strong class="text-ochre-200">{{ formatCoins(total) }}</strong><template v-if="couponReward">（含優惠券加碼 {{ formatCoins(couponReward) }}）</template>，下次結帳可折抵。</template>
        </span>
    </p>
</template>

<script setup lang="ts">
import { formatCoins } from '~/utils/coin'

const props = withDefaults(defineProps<{
    reward: number //商品回饋
    couponReward?: number //優惠券加碼
    awarded?: boolean //訂單已完成、已入帳
    voided?: boolean //訂單已取消或退款，不會回饋
    estimate?: boolean //結帳頁、購物車的試算（下單時才以最新設定確定）
}>(), { couponReward: 0, awarded: false, voided: false, estimate: false })
const total = computed(() => props.reward + props.couponReward)
</script>
