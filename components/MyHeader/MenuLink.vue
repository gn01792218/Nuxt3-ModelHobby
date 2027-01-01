<template>
    <!-- 頁首下拉選單裡的連結；目前頁面：左側豎條＋勾勾，跟主選單的膠囊樣式區隔 -->
    <NuxtLink :to="item.to" :aria-current="active ? 'page' : undefined"
        class="relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="active ? 'bg-acent-300/15 font-medium text-acent-200' : 'hover:bg-main-50/10'">
        <span v-if="active" class="absolute inset-y-1.5 left-0 w-1 rounded-full bg-acent-400" aria-hidden="true" />
        <UIcon :name="item.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span class="flex-1">{{ item.label }}<span v-if="note" class="block text-xs text-ochre-200">{{ note }}</span></span>
        <span v-if="badge" class="rounded-full bg-acent-700 px-1.5 text-xs font-bold leading-5 text-white">{{ badge }}<span class="sr-only">（{{ badgeLabel }}）</span></span>
        <UIcon v-if="active" name="i-heroicons-check-20-solid" class="h-4 w-4 shrink-0" aria-hidden="true" />
    </NuxtLink>
</template>

<script setup lang="ts">
import type { SiteNavItem } from '~/composables/useSiteNav'

withDefaults(defineProps<{
    item: SiteNavItem
    active: boolean
    badge?: number // 項目旁的數量提示（例如未拆封禮物），0 不顯示
    badgeLabel?: string
    note?: string // 名稱下方的一行小字提醒（例如洞洞樂獎品待寄）
}>(), { badge: 0, badgeLabel: '', note: '' })
</script>
