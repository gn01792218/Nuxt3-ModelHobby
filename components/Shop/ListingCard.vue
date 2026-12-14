<template>
    <NuxtLink :to="`/shop/${listing.id}`" class="block">
        <ShowcaseCard class="relative transition-transform duration-150 hover:-translate-y-1">
            <div class="relative aspect-[4/3] w-full overflow-hidden bg-olive-950">
                <ModelCoverImage :model="listing.model" :src="getListingImages(listing)[0]" :finish-fallback="false" :alt="title" sizes="50vw sm:33vw lg:300px" />
                <div class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-olive-950/95 to-transparent" />
                <span v-if="listing.meetupOnly" class="absolute top-2 left-2 rounded-sm bg-earth-600/90 px-2 py-0.5 text-xs font-bold text-earth-50">僅限面交</span>
                <VideoBadge v-if="getListingVideos(listing).length" class="absolute bottom-2 right-2" />
                <span v-if="available <= 0" class="absolute top-2 right-2 rounded-sm bg-steel-700/90 px-2 py-0.5 text-xs font-bold text-steel-50">已售完</span>
            </div>
            <!-- 資訊區撐滿剩餘高度，售價列推到底部，同一列卡片的售價對齊 -->
            <div class="flex flex-1 flex-col p-2 sm:p-3">
                <TruncateText class="text-sm sm:text-base font-black tracking-wide text-olive-50" :text="title" />
                <ModelTagChips class="mt-2" :model="listing.model" />
                <div class="mt-auto space-y-1 pt-2">
                    <ShopPlatformSaving :price="listing.price" :platform-prices="listing.platformPrices" />
                    <div class="flex items-end justify-between gap-2">
                        <ShopPrice :price="listing.price" />
                        <span class="text-xs text-olive-300">剩 {{ available }} 件</span>
                    </div>
                </div>
            </div>
        </ShowcaseCard>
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
