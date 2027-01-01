<template>
    <!-- 膠囊樣式的導覽連結（主選單、後台側邊欄共用），其餘 class 照常加在元件上 -->
    <!-- 深藍底（main / main-900）上的文字對比：一般項目 main-50、目前頁面 acent-50 疊在 acent-300/20 膠囊底上，皆 4.5:1 以上 -->
    <NuxtLink :to="item.to" :aria-current="active ? 'page' : undefined"
        class="inline-flex items-center rounded-full py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="[dense ? 'gap-1 px-2.5 sm:gap-1.5 sm:px-3.5' : 'gap-1.5 px-3.5', active ? 'bg-acent-300/20 text-acent-50 ring-1 ring-inset ring-acent-300/50' : 'text-main-50 hover:bg-main-50/10']">
        <UIcon :name="item.icon" class="h-4 w-4 shrink-0" :class="{ 'max-[399px]:hidden': dense }" aria-hidden="true" />
        <span>{{ item.label }}</span>
        <!-- 紅點：acent-400 在深藍底上作為圖形對比 3:1 以上，文字改由 sr-only 報讀 -->
        <span v-if="item.dot" class="relative -ml-0.5 -mt-3 h-2 w-2 shrink-0 rounded-full bg-acent-400 ring-2 ring-main-900" aria-hidden="true" />
        <span v-if="item.dot" class="sr-only">（{{ item.dot }}）</span>
    </NuxtLink>
</template>

<script setup lang="ts">
import type { SiteNavItem } from '~/composables/useSiteNav'

defineProps<{
    item: SiteNavItem
    active: boolean
    dense?: boolean //手機版縮小內距、窄螢幕（400px 以下）只顯示文字，頁首主選單用，讓搜尋框有足夠寬度
}>()
</script>
