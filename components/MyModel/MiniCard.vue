<template>
    <!-- 精簡作品卡片：方形代表圖＋一行名稱，整張連到展示頁；用在次要的推薦區（例如作者小卡的其他作品），跟主要的展示卡片做出區隔 -->
    <NuxtLink
        :to="`/Gallery/${model.id}`"
        class="group block min-w-0 overflow-hidden rounded-md bg-olive-900 ring-1 ring-olive-950 transition hover:-translate-y-0.5 hover:ring-acent-400/60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
        <div class="relative aspect-[1/1] w-full overflow-hidden bg-olive-950">
            <ModelCoverImage :model="model" :alt="getModelDisplayName(model)" :sizes="sizes" />
            <span v-if="onSale" class="absolute left-1 top-1 rounded-sm bg-main-700 px-1.5 py-0.5 text-xs font-bold text-main-50">販售中</span>
        </div>
        <TruncateText class="px-2 py-1.5 text-xs font-bold text-olive-50 group-hover:text-acent-200" :text="getModelDisplayName(model)" :touch-lines="1" />
    </NuxtLink>
</template>

<script setup lang="ts">
import type { Model } from '~/types/model'

// sizes：圖片實際顯示寬度，依呼叫端的格線決定
const props = defineProps<{
    model: Model
    sizes: string
}>()

const { getSaleListing } = useSaleListings()
const onSale = computed(() => !!getSaleListing(props.model.id))
</script>
