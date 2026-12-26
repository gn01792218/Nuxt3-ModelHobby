<template>
    <!-- 商品明細：省下百分比徽章＋劃掉的外部平台售價＋省下金額與原因 -->
    <div v-if="saving && variant === 'detail'" v-bind="$attrs" class="flex items-center gap-3 rounded-lg bg-acent-950/70 p-3 ring-1 ring-acent-500/50">
        <div class="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-md bg-acent-600 text-white shadow-lg shadow-acent-900/50">
            <template v-if="saving.percent >= 1">
                <span class="text-xs font-bold leading-none">省</span>
                <span class="font-mono text-lg font-black leading-tight">{{ saving.percent }}%</span>
            </template>
            <UIcon v-else name="i-heroicons-tag-solid" class="h-6 w-6" />
        </div>
        <div class="min-w-0 space-y-0.5">
            <p class="text-sm text-steel-300">
                {{ saving.label }}售價 <s class="font-mono">NT$ {{ saving.price.toLocaleString('en-US') }}</s>
            </p>
            <p class="text-base font-black text-acent-200">在本站購買直接省 NT$ {{ saving.amount.toLocaleString('en-US') }}</p>
            <p class="text-xs text-steel-300">{{ saving.label }}售價含平台手續費等成本，向本站購買不用負擔這筆費用。</p>
        </div>
    </div>
    <!-- 商品卡片：劃掉的外部平台售價＋省下金額標籤 -->
    <div v-else-if="saving && variant === 'card'" v-bind="$attrs" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <s class="font-mono text-olive-200">{{ saving.label }} NT$ {{ saving.price.toLocaleString('en-US') }}</s>
        <span class="whitespace-nowrap rounded-sm bg-acent-600 px-1.5 py-0.5 font-bold text-white">省 NT$ {{ saving.amount.toLocaleString('en-US') }}</span>
    </div>
    <!-- 窄空間（跑馬燈小卡）：只放省下金額標籤 -->
    <span v-else-if="saving" v-bind="$attrs" class="whitespace-nowrap rounded-sm bg-acent-600 px-1.5 py-0.5 text-xs font-bold text-white" :title="`${saving.label}售價 NT$ ${saving.price.toLocaleString('en-US')}`">
        <span class="sr-only">比{{ saving.label }}</span>省 {{ saving.amount.toLocaleString('en-US') }}
    </span>
</template>

<script setup lang="ts">
// 前台比價：商品有同時掛外部平台且外部售價較高時，顯示在本站購買省多少；沒有比價時不渲染任何東西
// 模板最外層有註解，屬性不會自動套到元素上（SSR 與瀏覽器結果也不同），改成每個分支明確綁定 $attrs
defineOptions({ inheritAttrs: false })
import type { PlatformPrice } from "~/types/shop"

const props = withDefaults(defineProps<{
    price: number
    platformPrices: PlatformPrice[]
    variant?: 'detail' | 'card' | 'chip'
}>(), {
    variant: 'card'
})

const saving = computed(() => getPlatformSaving(props.price, props.platformPrices))
</script>
