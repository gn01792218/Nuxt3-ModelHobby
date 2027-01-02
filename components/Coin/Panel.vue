<template>
    <!-- 我的模幣：餘額、怎麼賺怎麼用、領取代碼的插槽與最近異動（收合）；一律顯示，讓還沒有模幣的會員也知道怎麼拿 -->
    <section aria-labelledby="coin-title" class="mb-8">
        <h2 id="coin-title" class="mb-2 text-base font-bold text-ochre-200">模幣</h2>
        <PanelCard class="space-y-3">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span class="text-sm text-steel-300">目前餘額</span>
                <strong v-if="summary" class="text-2xl font-black text-ochre-200"><CoinAmount :amount="summary.balance" /></strong>
                <span v-else class="text-sm text-steel-300">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</span>
            </div>
            <ul class="list-disc space-y-0.5 pl-5 text-xs text-steel-300">
                <li>1 模幣 = NT$ 1，不會過期。</li>
                <li>購買商品、訂單完成（確認收貨）後依商品回饋模幣；部分優惠券也會送模幣。</li>
                <li>結帳時可折抵商品金額（每筆最多折 {{ siteSettings.coinMaxUsePercent }}%，不折運費），也能在商店兌換數位套件。</li>
            </ul>
            <slot />
            <div v-if="summary?.logs.length">
                <button type="button" class="flex items-center gap-1 text-sm font-bold text-steel-100" :aria-expanded="open" @click="open = !open">
                    異動紀錄
                    <UIcon name="i-heroicons-chevron-down-20-solid" class="h-5 w-5 transition-transform motion-reduce:transition-none" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
                </button>
                <CollapseSection :open="open">
                    <CoinLogList :logs="summary.logs" class="pt-2" />
                </CollapseSection>
            </div>
        </PanelCard>
    </section>
</template>

<script setup lang="ts">
import type { CoinSummary } from '~/types/coin'

defineProps<{ summary: CoinSummary | null, loadFailed?: boolean }>()
const { siteSettings } = useSiteSettings()
const open = ref(false)
</script>
