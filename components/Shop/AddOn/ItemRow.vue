<template>
    <div class="flex items-center gap-3 rounded-lg p-2 ring-1" :class="tone.card">
        <NuxtLink :to="`/shop/${listing.id}`" class="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-olive-950" @click="emit('navigate')">
            <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" :alt="getListingTitle(listing)" sizes="64px" />
        </NuxtLink>
        <div class="min-w-0 flex-1">
            <NuxtLink :to="`/shop/${listing.id}`" class="hover:underline" @click="emit('navigate')">
                <TruncateText :text="getListingTitle(listing)" class="text-sm font-bold" :class="tone.title" />
            </NuxtLink>
            <p class="flex flex-wrap items-baseline gap-x-2">
                <span class="whitespace-nowrap font-mono text-base font-black" :class="tone.price">加購價 NT$ {{ price.toLocaleString('en-US') }}</span>
                <span class="text-xs line-through" :class="tone.muted">NT$ {{ listing.price.toLocaleString('en-US') }}</span>
                <span class="rounded-sm bg-acent-700 px-1.5 py-0.5 text-xs font-bold text-acent-50">省 NT$ {{ (listing.price - price).toLocaleString('en-US') }}</span>
            </p>
            <p class="flex flex-wrap gap-x-2 text-xs" :class="tone.muted">
                <span v-if="note">{{ note }}</span>
                <span v-if="stockHint" class="font-bold" :class="tone.alert">{{ stockHint }}</span>
            </p>
        </div>
        <slot />
    </div>
</template>

<script setup lang="ts">
import type { PublicListingSummary } from "~/types/shop"
import { getAddOnStockHint } from "~/utils/addOn"
import { getAddOnTone, type AddOnTone } from "~/utils/addOnTone"

// 一個加購品的列（加購清單、加購專區共用）：縮圖、名稱、加購價／原價／省多少、件數說明與剩餘件數的稀缺提示；右側動作按鈕用 default slot
const props = withDefaults(defineProps<{
    listing: PublicListingSummary
    price: number
    note?: string
    tone?: AddOnTone
}>(), { tone: 'page', note: '' })
const emit = defineEmits<{ navigate: [] }>()

const tone = computed(() => getAddOnTone(props.tone))
const stockHint = computed(() => getAddOnStockHint(getListingAvailable(props.listing)))
</script>
