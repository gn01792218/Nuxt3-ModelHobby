<template>
    <UCard
        class="relative cursor-pointer transition-transform duration-150 hover:-translate-y-1"
        :ui="{ base: 'overflow-hidden', rounded: 'rounded-md', ring: 'ring-1 ring-olive-950', background: 'bg-olive-800', shadow: 'shadow-lg shadow-black/40', body: { padding: 'p-0' } }"
        @click="navergateToGallery(model.id)"
    >
        <!-- 圖片區：固定比例 + object-cover，避免圖片被拉伸變形 -->
        <div class="relative aspect-[4/3] w-full overflow-hidden bg-olive-950">
            <ModelCoverImage :model="model" sizes="50vw sm:33vw lg:300px" />
            <div class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-olive-950/95 to-transparent" />
            <FavoriteButton class="absolute top-2 right-2 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-sm bg-olive-950/80 px-2 py-1 text-orange-400 ring-1 ring-olive-600/60" :model="model" />
        </div>

        <!-- 資訊區 -->
        <div class="p-2 sm:p-3">
            <TruncateText class="text-sm sm:text-base font-black uppercase tracking-wide text-olive-50" :text="getModelDisplayName(model)" />
            <ModelTagChips class="mt-2" :model="model" />
            <p class="mt-2 text-[11px] text-olive-300">作者：{{ authorName }}</p>
            <!-- 這款模型有上架中的商品時，直接前往商品頁（多件時最低價那件）；阻止冒泡，避免同時觸發卡片的前往展示頁 -->
            <NuxtLink
                v-if="saleListing"
                :to="`/shop/${saleListing.id}`"
                class="mt-2 flex w-full items-center justify-center gap-1 rounded-sm bg-main-700 px-2 py-1.5 text-xs font-bold text-main-50 ring-1 ring-main-500/60 transition-colors hover:bg-main-600 sm:text-sm"
                @click.stop
            >
                <UIcon name="i-heroicons-shopping-bag" class="h-4 w-4 shrink-0" />
                <span class="truncate">販售中 NT$ {{ saleListing.price.toLocaleString('en-US') }}</span>
                <UIcon name="i-heroicons-arrow-right" class="h-3.5 w-3.5 shrink-0" />
            </NuxtLink>
        </div>
    </UCard>
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

const props = defineProps<{
    model:Model,
}>()

const { navergateToGallery } = useMyModel()
const { authorName } = useModelAuthor()
const { getSaleListing } = useSaleListings()
const saleListing = computed(() => getSaleListing(props.model.id))

</script>
