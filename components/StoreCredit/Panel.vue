<template>
    <!-- 我的購物金：餘額＋最近異動（收合），餘額是 0 又沒有紀錄時不顯示 -->
    <section v-if="summary && (summary.balance !== 0 || summary.logs.length)" aria-labelledby="store-credit-title" class="mb-8">
        <h2 id="store-credit-title" class="mb-2 text-base font-bold text-ochre-200">購物金</h2>
        <PanelCard class="space-y-3">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span class="text-sm text-steel-300">目前餘額</span>
                <strong class="text-2xl font-black" :class="summary.balance < 0 ? 'text-acent-300' : 'text-ochre-200'">NT$ {{ summary.balance.toLocaleString('en-US') }}</strong>
            </div>
            <p class="text-xs text-steel-300">{{ summary.balance < 0 ? '退款收回了已經用掉的購物金，之後回饋的購物金會先抵扣。' : '結帳時自動折抵商品金額（不折運費），不過期。' }}</p>
            <div v-if="summary.logs.length">
                <button type="button" class="flex items-center gap-1 text-sm font-bold text-steel-100" :aria-expanded="open" @click="open = !open">
                    異動紀錄
                    <UIcon name="i-heroicons-chevron-down-20-solid" class="h-5 w-5 transition-transform motion-reduce:transition-none" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
                </button>
                <CollapseSection :open="open">
                    <StoreCreditLogList :logs="summary.logs" class="pt-2" />
                </CollapseSection>
            </div>
        </PanelCard>
    </section>
</template>

<script setup lang="ts">
import type { StoreCreditSummary } from '~/types/storeCredit'

defineProps<{ summary: StoreCreditSummary | null }>()
const open = ref(false)
</script>
