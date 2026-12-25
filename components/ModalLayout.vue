<template>
    <!-- 標題列與按鈕列用 sticky 貼在畫面上下緣，內容跟著彈窗一起捲動（不另外做內部捲動區，避免 iOS 上滑不動） -->
    <div class="flex flex-col rounded-lg bg-white text-steel-800 dark:bg-steel-950 dark:text-steel-100">
        <header class="sticky top-0 z-20 flex items-start gap-3 rounded-t-lg border-b border-steel-200 bg-white px-4 py-3 dark:border-steel-800 dark:bg-steel-950 sm:px-6">
            <span v-if="icon" class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-main-100 text-main-700 dark:bg-main-900 dark:text-main-200" aria-hidden="true">
                <UIcon :name="icon" class="h-5 w-5" />
            </span>
            <div class="min-w-0 flex-1 self-center">
                <h2 class="break-words text-lg font-bold leading-snug">{{ title }}</h2>
                <p v-if="subtitle" class="break-words text-sm text-steel-600 dark:text-steel-300">{{ subtitle }}</p>
            </div>
            <slot name="actions" />
            <UButton icon="i-heroicons-x-mark" color="gray" variant="ghost" aria-label="關閉" :disabled="busy" @click="emit('close')" />
        </header>
        <div class="space-y-4 p-4 sm:px-6">
            <p v-if="description" class="text-sm text-steel-600 dark:text-steel-300">{{ description }}</p>
            <slot />
        </div>
        <footer class="sticky bottom-0 z-20 rounded-b-lg border-t border-steel-200 bg-white px-4 py-3 dark:border-steel-800 dark:bg-steel-950 sm:px-6">
            <p v-if="error" class="mb-2 text-sm text-acent-600 dark:text-acent-300" role="alert">{{ error }}</p>
            <div class="flex flex-wrap items-center gap-3">
                <slot name="footer-start" />
                <div class="ml-auto flex gap-3">
                    <slot name="footer" />
                </div>
            </div>
        </footer>
    </div>
</template>

<script setup lang="ts">
// 彈窗版面（標題列、內容、底部按鈕列），放在 UModal 裡面用；有表單的彈窗用 FormModal，不用直接用這個
// actions：標題列右側的按鈕；footer-start：底部左側的次要按鈕或提示；footer：底部右側的按鈕
defineProps<{
    title: string
    subtitle?: string //標題下方的一行補充，例如正在編輯哪一筆
    description?: string //內容最上方的說明
    icon?: string
    error?: string //顯示在按鈕列上方的錯誤訊息
    busy?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
</script>
