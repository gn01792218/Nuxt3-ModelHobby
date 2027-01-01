<template>
    <NuxtLink :to="`/shop/${listing.id}`" class="flex w-56 shrink-0 items-center gap-2 rounded-lg bg-main-900/80 p-1.5 pr-3 ring-1 ring-main-700/60 transition-colors hover:bg-main-800 hover:ring-acent-400">
        <div class="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-olive-950">
            <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" :alt="title" sizes="48px" />
        </div>
        <div class="min-w-0 flex-1">
            <TruncateText class="text-sm font-bold text-main-50" :text="title" :touch-lines="1" />
            <div class="flex flex-wrap items-center gap-x-1.5">
                <ShopPrice :price="listing.price" />
                <ShopPlatformSaving variant="chip" :price="listing.price" :platform-prices="listing.platformPrices" />
            </div>
        </div>
    </NuxtLink>
</template>

<script setup lang="ts">
// 跑馬燈用的橫向商品小卡：小圖＋名稱＋售價（有外部平台比價時加省下金額標籤）
import type { PublicListingSummary } from "~/types/shop"

const props = defineProps<{
    listing: PublicListingSummary
}>()

const title = computed(() => getListingTitle(props.listing))
</script>
