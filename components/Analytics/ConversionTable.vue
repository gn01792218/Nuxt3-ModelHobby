<template>
    <div>
        <!-- 漏斗總覽：每一階後面附「佔瀏覽的比例」，方便看哪一階掉最多 -->
        <ol class="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <li v-for="step in funnel" :key="step.label" class="rounded-lg bg-steel-900/60 p-3">
                <p class="text-xs text-steel-300">{{ step.label }}</p>
                <p class="text-2xl font-bold tabular-nums text-white">{{ step.value.toLocaleString('en-US') }}</p>
                <p v-if="step.rate !== undefined" class="text-xs text-steel-300">佔瀏覽 {{ formatRate(step.rate) }}</p>
            </li>
        </ol>
        <p v-if="!rows.length" class="py-6 text-center text-sm text-steel-300">這段期間還沒有商品被瀏覽或下單</p>
        <template v-else>
            <!-- 手機：每件商品一張小卡，數字排成一行，不用橫向捲動 -->
            <ul class="space-y-2 sm:hidden">
                <li v-for="row in visibleRows" :key="row.id" class="rounded-lg bg-steel-900/60 p-3 text-sm">
                    <AnalyticsConversionName :row="row" />
                    <p class="mt-1 text-xs tabular-nums text-steel-200">瀏覽 {{ row.views }}・購物車 {{ row.carts }}・下單 {{ row.orders }}・成交 {{ row.paid }}（{{ formatRate(getRatePercent(row.paid, row.views)) }}）</p>
                </li>
            </ul>
            <div class="hidden overflow-x-auto sm:block">
                <table class="w-full min-w-[560px] text-sm">
                    <thead class="text-left text-steel-300">
                        <tr>
                            <th class="py-1 font-normal">商品</th>
                            <th class="py-1 text-right font-normal">瀏覽</th>
                            <th class="py-1 text-right font-normal">加入購物車</th>
                            <th class="py-1 text-right font-normal">下單</th>
                            <th class="py-1 text-right font-normal">成交</th>
                            <th class="py-1 text-right font-normal">成交率</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="row in visibleRows" :key="row.id" class="border-t border-steel-700 align-top">
                            <td class="max-w-[16rem] py-1.5 pr-2"><AnalyticsConversionName :row="row" /></td>
                            <td class="py-1.5 text-right tabular-nums">{{ row.views.toLocaleString('en-US') }}</td>
                            <td class="py-1.5 text-right tabular-nums">{{ row.carts.toLocaleString('en-US') }}</td>
                            <td class="py-1.5 text-right tabular-nums">{{ row.orders.toLocaleString('en-US') }}</td>
                            <td class="py-1.5 text-right tabular-nums">{{ row.paid.toLocaleString('en-US') }}</td>
                            <td class="py-1.5 text-right tabular-nums">{{ formatRate(getRatePercent(row.paid, row.views)) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <UButton
                v-if="rows.length > COLLAPSED_COUNT"
                class="mt-2"
                size="xs"
                color="primary"
                variant="link"
                :label="showAll ? '只顯示前 20 件' : `顯示全部 ${rows.length} 件`"
                @click="showAll = !showAll"
            />
        </template>
    </div>
</template>

<script setup lang="ts">
import type { ListingConversion } from '~/composables/api/useAnalyticsAPI'
import { getRatePercent } from '~/utils/pageView'

// 商品轉換：上方漏斗總覽（瀏覽 → 加入購物車 → 下單 → 成交），下方每件商品的數字，依瀏覽次數排序
// 有人加入購物車卻沒人下單的商品標出來，方便檢查價格或運費
const props = defineProps<{
    rows: ListingConversion[]
}>()

const COLLAPSED_COUNT = 20
const showAll = ref(false)
const visibleRows = computed(() => showAll.value ? props.rows : props.rows.slice(0, COLLAPSED_COUNT))

const funnel = computed(() => {
    const sum = (key: 'views' | 'carts' | 'orders' | 'paid') => props.rows.reduce((total, row) => total + row[key], 0)
    const views = sum('views')
    return [
        { label: '商品瀏覽', value: views },
        { label: '加入購物車', value: sum('carts'), rate: getRatePercent(sum('carts'), views) },
        { label: '下單', value: sum('orders'), rate: getRatePercent(sum('orders'), views) },
        { label: '成交', value: sum('paid'), rate: getRatePercent(sum('paid'), views) },
    ]
})

function formatRate(rate: number | null | undefined) {
    return rate === null || rate === undefined ? '–' : `${rate}%`
}
</script>
