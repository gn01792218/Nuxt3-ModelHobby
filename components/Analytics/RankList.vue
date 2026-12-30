<template>
    <section class="min-w-0">
        <h4 class="mb-2 font-bold text-steel-100">{{ title }}</h4>
        <p v-if="!items.length" class="text-sm text-steel-300">{{ emptyText }}</p>
        <ol v-else class="space-y-1">
            <li v-for="(item, index) in items" :key="item.id" class="flex items-center gap-3 rounded px-2 py-1.5 text-sm odd:bg-steel-900/60">
                <span class="w-6 shrink-0 text-right font-bold tabular-nums" :class="index < 3 ? 'text-ochre-300' : 'text-steel-300'">{{ index + 1 }}</span>
                <div v-if="item.cover" class="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-olive-950">
                    <ModelCoverImage :model="item.cover.model" :src="item.cover.src ?? undefined" :finish-fallback="item.cover.finishFallback" sizes="40px" />
                </div>
                <NuxtLink v-if="getLink(item)" :to="getLink(item)" class="min-w-0 flex-1 rounded hover:text-acent-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300">
                    <TruncateText :text="item.name" />
                </NuxtLink>
                <TruncateText v-else class="min-w-0 flex-1" :text="item.name" />
                <span class="flex shrink-0 flex-col items-end">
                    <span class="tabular-nums text-steel-200">{{ item.views.toLocaleString('en-US') }} 次</span>
                    <AnalyticsChangeBadge :current="item.views" :previous="item.previousViews" />
                </span>
            </li>
        </ol>
    </section>
</template>

<script setup lang="ts">
import type { TopViewItem } from '~/composables/api/useAnalyticsAPI'

// 瀏覽統計的熱門排行清單（名次、縮圖、名稱連結、瀏覽次數與比前期增減），前三名用赭黃色標示
// 連結優先用 linkFor 指定（例如作品連到後台模型頁），沒有就用 API 給的 link，都沒有就不加連結
const props = defineProps<{
    title: string
    items: TopViewItem[]
    emptyText: string
    linkFor?: (id: number) => string
}>()

function getLink(item: TopViewItem) {
    return props.linkFor ? props.linkFor(item.id) : item.link
}
</script>
