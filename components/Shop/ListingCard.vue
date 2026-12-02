<template>
    <NuxtLink :to="`/shop/${listing.id}`" class="block">
        <UCard
            class="relative h-full transition-transform duration-150 hover:-translate-y-1"
            :ui="{ base: 'overflow-hidden h-full', rounded: 'rounded-md', ring: 'ring-1 ring-olive-950', background: 'bg-olive-800', shadow: 'shadow-lg shadow-black/40', body: { padding: 'p-0' } }"
        >
            <div class="relative aspect-[4/3] w-full overflow-hidden bg-olive-950">
                <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" :alt="title" sizes="50vw sm:33vw lg:300px" />
                <div class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-olive-950/95 to-transparent" />
                <span v-if="listing.meetupOnly" class="absolute top-2 left-2 rounded-sm bg-earth-600/90 px-2 py-0.5 text-[11px] font-bold text-earth-50">僅限面交</span>
                <span v-if="available <= 0" class="absolute top-2 right-2 rounded-sm bg-steel-700/90 px-2 py-0.5 text-[11px] font-bold text-steel-50">已售完</span>
            </div>
            <div class="p-2 sm:p-3">
                <TruncateText class="text-sm sm:text-base font-black tracking-wide text-olive-50" :text="title" />
                <ModelTagChips class="mt-2" :model="listing.model" />
                <div class="mt-2 flex items-end justify-between gap-2">
                    <ShopPrice :price="listing.price" />
                    <span class="text-[11px] text-olive-300">剩 {{ available }} 件</span>
                </div>
            </div>
        </UCard>
    </NuxtLink>
</template>

<script setup lang="ts">
import type { PublicListing } from "~/types/shop"

const props = defineProps<{
    listing: PublicListing
}>()

const title = computed(() => getListingTitle(props.listing))
const available = computed(() => getListingAvailable(props.listing))
</script>
