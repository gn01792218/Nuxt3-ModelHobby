<template>
    <PanelCard v-if="groups.length" class="space-y-3" aria-labelledby="add-on-suggestions-title">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 id="add-on-suggestions-title" class="flex items-center gap-1.5 font-black text-acent-200"><UIcon name="i-heroicons-gift" class="h-5 w-5" aria-hidden="true" />{{ title }}</h2>
            <ShopAddOnRulesButton />
        </div>
        <ShopAddOnOfferList :groups="groups" />
    </PanelCard>
</template>

<script setup lang="ts">
import type { AddOnGroup } from "~/composables/useAddOnGroups"

// 購物車頁、結帳頁的加購推薦：購物車裡的活動商品還能用加購價帶走的商品與解鎖進度（資料來自 useCartAddOnGroups）
defineProps<{
    groups: AddOnGroup[]
    title: string
}>()
</script>
