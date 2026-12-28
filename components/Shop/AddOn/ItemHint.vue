<template>
    <section class="space-y-3 rounded-xl bg-acent-950/40 p-4 ring-1 ring-acent-700/60" aria-label="加購價">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="flex items-center gap-1.5 font-black text-acent-200"><UIcon name="i-heroicons-gift" class="h-5 w-5" aria-hidden="true" />搭配活動商品享加購價</h2>
            <ShopAddOnRulesButton />
        </div>
        <div v-for="hint in hints" :key="hint.offer.id" class="space-y-2">
            <p class="flex flex-wrap items-baseline gap-x-2">
                <span class="whitespace-nowrap font-mono text-lg font-black text-acent-300">加購價 NT$ {{ hint.item.price.toLocaleString('en-US') }}</span>
                <span class="text-xs text-steel-300 line-through">NT$ {{ price.toLocaleString('en-US') }}</span>
                <span class="rounded-sm bg-acent-700 px-1.5 py-0.5 text-xs font-bold text-acent-50">省 NT$ {{ (price - hint.item.price).toLocaleString('en-US') }}</span>
                <span v-if="hint.endingHint" class="text-xs font-bold text-ochre-300">{{ hint.endingHint }}</span>
            </p>
            <p class="text-sm text-steel-200">
                「{{ hint.offer.title }}」：購物車裡有下列任一件活動商品時，這件商品自動以加購價計算，每件活動商品可加購 {{ hint.item.limitPerMain }} 件<template v-if="hint.offer.minMainAmount > 0">（活動商品合計滿 NT$ {{ hint.offer.minMainAmount.toLocaleString('en-US') }}）</template>。
            </p>
            <p v-if="hint.offer.description" class="whitespace-pre-line text-xs text-steel-300">{{ hint.offer.description }}</p>
            <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                <ShopListingMiniCard v-for="main in hint.mains" :key="main.id" :listing="main" />
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { AddOnItemHint } from "~/composables/useAddOnItemHints"

// 加購品的商品頁提示：這件商品搭配哪些活動商品可用加購價購買（活動條件與活動商品清單）
defineProps<{
    hints: AddOnItemHint[]
    price: number //這件商品目前售價
}>()
</script>
