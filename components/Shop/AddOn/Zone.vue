<template>
    <section v-if="groups.length" class="space-y-3 rounded-xl bg-acent-950/40 p-4 ring-1 ring-acent-700/60" aria-labelledby="add-on-zone-title">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="add-on-zone-title" class="flex items-center gap-1.5 text-lg font-black text-acent-200"><UIcon name="i-heroicons-gift" class="h-5 w-5" aria-hidden="true" />加購專區</h2>
            <ShopAddOnRulesButton />
        </div>
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <article v-for="group in groups" :key="group.offer.id" class="min-w-0 space-y-3 rounded-lg bg-steel-900/60 p-3 ring-1 ring-steel-500/30">
                <div>
                    <h3 class="flex flex-wrap items-center gap-x-2 font-bold text-steel-50">
                        {{ group.offer.title }}
                        <span v-if="group.endingHint" class="text-xs font-bold text-ochre-300">{{ group.endingHint }}</span>
                    </h3>
                    <p v-if="group.offer.description" class="whitespace-pre-line text-xs text-steel-300">{{ group.offer.description }}</p>
                    <ul class="mt-1 list-disc space-y-0.5 pl-4 text-xs text-steel-300">
                        <li v-for="condition in group.conditions" :key="condition">{{ condition }}</li>
                    </ul>
                </div>
                <div>
                    <p class="mb-1 text-xs font-bold text-steel-200">買任一件活動商品</p>
                    <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                        <ShopListingMiniCard v-for="main in group.mains" :key="main.id" :listing="main" />
                    </div>
                </div>
                <div>
                    <p class="mb-1 text-xs font-bold text-steel-200">就能用加購價帶走</p>
                    <ul class="space-y-2">
                        <li v-for="entry in group.items" :key="entry.listing.id">
                            <ShopAddOnItemRow :listing="entry.listing" :price="entry.item.price" :note="`每件活動商品可加購 ${entry.item.limitPerMain} 件`" />
                        </li>
                    </ul>
                </div>
            </article>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"

// 商店頁的加購專區：所有進行中的加購活動，各自的活動商品與加購品；稀缺提示只用真實資料（剩餘件數、活動倒數）
// 活動只在瀏覽器端載入，SSR 與載入失敗時不顯示
const props = defineProps<{
    listings: PublicListingSummary[]
}>()
const { groups } = useAddOnShowcase(toRef(props, 'listings'))
</script>
