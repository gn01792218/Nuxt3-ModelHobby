<template>
    <ul class="space-y-3">
        <li v-for="coupon in coupons" :key="coupon.id">
            <CouponSummaryCard :summary="coupon" :code="coupon.usable && !isCoinOnlyCoupon(coupon) ? coupon.code : null" :muted="!coupon.usable">
                <span class="rounded px-2 py-0.5 text-xs font-bold" :class="coupon.usable ? 'bg-ochre-400 text-earth-950' : 'bg-steel-700 text-steel-200'">{{ coupon.statusText }}</span>
                <UButton
                    v-if="coupon.usable && coupon.code && isCoinOnlyCoupon(coupon)"
                    size="xs"
                    color="primary"
                    icon="i-heroicons-gift"
                    label="領取模幣"
                    :loading="redeemingCode === coupon.code"
                    :disabled="!!redeemingCode"
                    @click="emit('redeem', coupon.code)"
                />
                <span v-else-if="coupon.usable && coupon.remainingUses !== null" class="text-xs text-steel-300">還可使用 {{ coupon.remainingUses }} 次</span>
                <span v-if="coupon.usable && !coupon.code && autoHint" class="text-xs text-earth-200">結帳時符合條件自動列出</span>
            </CouponSummaryCard>
        </li>
    </ul>
</template>

<script setup lang="ts">
import type { MyCoupon } from "~/types/coupon"
import { isCoinOnlyCoupon } from "~/utils/coupon"

// 我的優惠券的一區清單：狀態標籤、剩餘次數；公開優惠碼可複製（已不能用的不顯示代碼），autoHint 時沒有代碼的券標示結帳自動列出
// 可領取的只送模幣優惠碼不顯示複製，改成「領取模幣」按鈕（送 redeem 事件由頁面呼叫領取，redeemingCode 為領取中的代碼）
withDefaults(defineProps<{ coupons: MyCoupon[], autoHint?: boolean, redeemingCode?: string | null }>(), { autoHint: false, redeemingCode: null })
const emit = defineEmits<{ redeem: [code: string] }>()
</script>
