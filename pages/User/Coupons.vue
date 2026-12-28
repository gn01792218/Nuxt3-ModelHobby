<template>
    <main class="mx-auto max-w-3xl">
        <SectionTitle title="我的優惠券" icon="i-heroicons-ticket" />
        <p class="mb-4 text-sm text-steel-300">賣家發給你的專屬優惠券，結帳時符合條件會自動列出，每筆訂單限用一張。{{ COUPON_NO_REFUND_NOTICE }}</p>
        <div v-if="coupons === null" class="py-16 text-center text-steel-300">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</div>
        <div v-else-if="!coupons.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">目前沒有專屬優惠券。</p>
            <UButton to="/shop" color="primary" label="去逛逛商品" />
        </div>
        <ul v-else class="space-y-3">
            <li v-for="coupon in coupons" :key="coupon.id">
                <CouponSummaryCard :summary="coupon" :muted="!coupon.usable">
                    <span class="rounded px-2 py-0.5 text-xs font-bold" :class="coupon.usable ? 'bg-ochre-400 text-earth-950' : 'bg-steel-700 text-steel-200'">{{ coupon.statusText }}</span>
                    <span v-if="coupon.usable && coupon.remainingUses !== null" class="text-xs text-steel-300">還可使用 {{ coupon.remainingUses }} 次</span>
                </CouponSummaryCard>
            </li>
        </ul>
        <p class="mt-6 text-sm text-steel-300">
            公開優惠碼與活動請看 <NuxtLink to="/shop" class="text-main-300 underline">商店</NuxtLink>。
        </p>
    </main>
</template>

<script setup lang="ts">
import useCouponAPI from "~/composables/api/useCouponAPI"
import type { MyCoupon } from "~/types/coupon"
import { COUPON_NO_REFUND_NOTICE } from "~/utils/coupon"

// 我的優惠券（限登入）：站長發給本人的會員專屬券，可用的排前面
const { getMyCoupons } = useCouponAPI()
const coupons = ref<MyCoupon[] | null>(null)
const loadFailed = ref(false)
onMounted(async () => {
    const result = await getMyCoupons()
    loadFailed.value = !result
    coupons.value = result
})

usePageSeo(() => ({ title: '我的優惠券' }))
</script>
