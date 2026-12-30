<template>
    <!-- 文字顏色依卡片底色由呼叫端用 class 指定 -->
    <div class="text-xs">
        <p class="inline-flex items-center gap-1" :title="title">
            <UIcon name="i-heroicons-eye" class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span v-if="count">瀏覽 {{ count.total.toLocaleString('en-US') }}（近 7 天 {{ count.recent.toLocaleString('en-US') }}）</span>
            <span v-else>瀏覽 –</span>
        </p>
        <!-- 商品另外顯示累計的加入購物車、下單、成交 -->
        <p v-if="count && count.carts !== undefined" class="mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5" title="累計：加入購物車人次（同一訪客每天只算一次）、含這件商品的訂單筆數（含取消的）、其中已確認入帳的筆數">
            <UIcon name="i-heroicons-shopping-cart" class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>購物車 {{ count.carts }}・下單 {{ count.orders }}・成交 {{ count.paid }}</span>
            <AnalyticsCartNoOrderBadge :stat="count" />
        </p>
    </div>
</template>

<script setup lang="ts">
import type { ViewItemKind } from '~/utils/pageView'

// 後台卡片上的單項瀏覽次數（累計＋近 7 天），商品另外顯示累計的加入購物車、下單與成交；限站長頁面使用，同一類的數字所有卡片共用一次請求
const props = defineProps<{
    kind: ViewItemKind
    id: number
}>()

const { counts, load, getCount } = useItemViewCounts(props.kind)
//還沒抓過就抓一次（同時出現的卡片共用同一個請求）；要拿最新數字由頁面在進入時呼叫 load
onMounted(() => {
    if (!counts.value) load()
})
const count = computed(() => getCount(props.id))
const title = computed(() => count.value
    ? `累計 ${count.value.total} 人次瀏覽，近 7 天 ${count.value.recent} 人次（同一訪客每天只算一次，不含站長）`
    : '瀏覽次數載入中或載入失敗')
</script>
