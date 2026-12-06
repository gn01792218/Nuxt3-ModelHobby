<template>
    <section class="rounded-md p-3 text-sm ring-1" :class="COLOR_CLASSES[color]">
        <h3 class="mb-1 font-bold">{{ title }}（{{ issues.length }}）</h3>
        <ul class="space-y-1">
            <li v-for="(issue, index) in issues" :key="`${issue.listingId}-${index}`">
                <TruncateText class="font-medium" :text="issue.title" />
                <p class="text-xs">{{ issue.message }}</p>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import type { ShopeeExportIssue } from "~/utils/shopeeExport"

// 蝦皮匯出彈窗的檢查結果清單（略過／提醒）
defineProps<{
    title: string
    color: 'acent' | 'earth'
    issues: ShopeeExportIssue[]
}>()

const COLOR_CLASSES = {
    acent: 'text-acent-700 ring-acent-300 dark:text-acent-300 dark:ring-acent-700',
    earth: 'text-earth-800 ring-earth-300 dark:text-earth-200 dark:ring-earth-700',
}
</script>
