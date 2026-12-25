<template>
    <!-- min-w-0：fieldset 預設最小寬度是內容寬度，不加會被長內容撐開 -->
    <fieldset class="min-w-0 rounded-lg bg-steel-50 p-4 ring-1 ring-steel-200 dark:bg-steel-900 dark:ring-steel-700">
        <legend v-if="title" class="float-left mb-3 w-full text-sm font-bold text-main-700 dark:text-main-300">
            {{ title }}
            <span v-if="hint" class="ml-1 text-xs font-normal text-steel-600 dark:text-steel-300">{{ hint }}</span>
        </legend>
        <div class="clear-both grid grid-cols-1 gap-4" :class="COLUMN_CLASSES[columns]">
            <slot />
        </div>
    </fieldset>
</template>

<script setup lang="ts">
// 表單彈窗的欄位分組：手機單欄、sm 以上依 columns 分欄；要佔滿整列的欄位加 class="sm:col-span-full"
withDefaults(defineProps<{
    title?: string
    hint?: string
    columns?: 1 | 2 | 3
}>(), { columns: 2 })

const COLUMN_CLASSES = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' } as const
</script>
