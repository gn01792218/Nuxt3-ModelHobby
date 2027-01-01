<template>
    <ul class="space-y-3">
        <li v-for="coupon in coupons" :key="coupon.id">
            <CouponSummaryCard :summary="coupon" :code="coupon.usable ? coupon.code : null" :muted="!coupon.usable">
                <span class="rounded px-2 py-0.5 text-xs font-bold" :class="coupon.usable ? 'bg-ochre-400 text-earth-950' : 'bg-steel-700 text-steel-200'">{{ coupon.statusText }}</span>
                <span v-if="coupon.usable && coupon.remainingUses !== null" class="text-xs text-steel-300">還可使用 {{ coupon.remainingUses }} 次</span>
                <span v-if="coupon.usable && !coupon.code && autoHint" class="text-xs text-earth-200">結帳時符合條件自動列出</span>
            </CouponSummaryCard>
        </li>
    </ul>
</template>

<script setup lang="ts">
import type { MyCoupon } from "~/types/coupon"

// 我的優惠券的一區清單：狀態標籤、剩餘次數；公開優惠碼可複製（已不能用的不顯示代碼），autoHint 時沒有代碼的券標示結帳自動列出
withDefaults(defineProps<{ coupons: MyCoupon[], autoHint?: boolean }>(), { autoHint: false })
</script>
