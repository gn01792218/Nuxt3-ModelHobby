<template>
    <UCard
        class="relative cursor-pointer transition-transform duration-150 hover:-translate-y-1"
        :ui="{ base: 'overflow-hidden', rounded: 'rounded-md', ring: 'ring-1 ring-olive-950', background: 'bg-olive-800', shadow: 'shadow-lg shadow-black/40', body: { padding: 'p-0' } }"
        @click="navergateToGallery(model.id)"
    >
        <!-- 圖片區：固定比例 + object-cover，避免圖片被拉伸變形 -->
        <div class="relative aspect-[4/3] w-full overflow-hidden bg-olive-950">
            <ModelCoverImage :model="model" />
            <div class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-olive-950/95 to-transparent" />
            <FavoriteButton class="absolute top-2 right-2 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-sm bg-olive-950/80 px-2 py-1 text-orange-400 ring-1 ring-olive-600/60" :model="model" />
        </div>

        <!-- 資訊區 -->
        <div class="p-2 sm:p-3">
            <TruncateText class="text-sm sm:text-base font-black uppercase tracking-wide text-olive-50" :text="getModelDisplayName(model)" />
            <ModelTagChips class="mt-2" :model="model" />
            <p class="mt-2 text-[11px] text-olive-300">作者：{{ authorName }}</p>
        </div>
    </UCard>
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

defineProps<{
    model:Model,
}>()

const { navergateToGallery } = useMyModel()
const { authorName } = useModelAuthor()

</script>
