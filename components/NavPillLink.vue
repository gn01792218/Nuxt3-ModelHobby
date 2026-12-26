<template>
    <!-- 膠囊樣式的導覽連結（主選單、後台側邊欄共用），其餘 class 照常加在元件上 -->
    <!-- 深藍底（main / main-900）上的文字對比：一般項目 main-50、目前頁面 acent-50 疊在 acent-300/20 膠囊底上，皆 4.5:1 以上 -->
    <NuxtLink :to="item.to" :aria-current="active ? 'page' : undefined"
        class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="active ? 'bg-acent-300/20 text-acent-50 ring-1 ring-inset ring-acent-300/50' : 'text-main-50 hover:bg-main-50/10'">
        <UIcon :name="item.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ item.label }}</span>
    </NuxtLink>
</template>

<script setup lang="ts">
import type { SiteNavItem } from '~/composables/useSiteNav'

defineProps<{
    item: SiteNavItem
    active: boolean
}>()
</script>
