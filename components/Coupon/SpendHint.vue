<template>
    <section v-if="items.length" class="space-y-2" aria-label="再買一點就能用的優惠券">
        <ul class="space-y-2">
            <li v-for="(item, index) in items" :key="index" class="rounded-lg bg-earth-950/70 p-3 ring-1 ring-ochre-400/50">
                <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-ochre-200">
                    <UIcon name="i-heroicons-ticket" class="h-5 w-5 shrink-0 text-ochre-300" aria-hidden="true" />
                    <span>{{ item.title }}</span>
                    <span v-if="item.ruleText" class="rounded-full bg-ochre-300 px-2 py-0.5 text-xs text-earth-950">{{ item.ruleText }}</span>
                </p>
                <p class="mt-1.5 text-base font-black text-ochre-300">
                    {{ item.progress.scopeAll ? '' : '適用商品' }}再買 NT$ {{ formatAmount(item.progress.shortfall) }} 就能用！
                </p>
                <ProgressBar
                    class="mt-1.5" :value="item.progress.current" :max="item.progress.minSpend" track-class="bg-earth-800" bar-class="bg-ochre-400"
                    :label="`${item.title}：已買 NT$ ${formatAmount(item.progress.current)}，滿 NT$ ${formatAmount(item.progress.minSpend)} 可用`"
                />
                <p class="mt-1 text-xs text-earth-200">已買 NT$ {{ formatAmount(item.progress.current) }}／滿 NT$ {{ formatAmount(item.progress.minSpend) }}{{ item.progress.scopeAll ? '' : '（只算適用商品）' }}</p>
            </li>
        </ul>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <UButton to="/shop" color="primary" icon="i-heroicons-arrow-uturn-left" label="回商店湊單" />
            <span class="text-xs text-steel-300">購物車內容會保留</span>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { CouponSpendProgress } from "~/types/coupon"

// 優惠券湊單提示（結帳頁、購物車共用）：只差最低消費的券，列出還差多少與進度，並提供回商店湊單的按鈕；items 由呼叫端排好（差最少的在前）
defineProps<{
    items: { title: string, ruleText?: string, progress: CouponSpendProgress }[]
}>()

function formatAmount(value: number) {
    return value.toLocaleString('en-US')
}
</script>
