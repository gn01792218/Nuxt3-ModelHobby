<template>
    <label
        class="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium ring-1 ring-inset transition-colors focus-within:ring-2 focus-within:ring-main-500 motion-reduce:transition-none"
        :class="disabled
            ? 'cursor-not-allowed text-steel-500 ring-steel-300 dark:text-steel-400 dark:ring-steel-700'
            : 'cursor-pointer text-main-700 ring-main-300 hover:bg-main-50 dark:text-main-200 dark:ring-main-600 dark:hover:bg-main-900'"
    >
        <UIcon name="i-heroicons-arrow-up-tray" class="h-4 w-4 shrink-0" aria-hidden="true" />
        {{ label }}
        <input type="file" class="sr-only" :accept="accept" :multiple="multiple" :disabled="disabled" @change="onChange">
    </label>
</template>

<script setup lang="ts">
// 選檔按鈕：取代瀏覽器原生的檔案欄位樣式；選完會清空欄位，同一個檔案可以再選一次
withDefaults(defineProps<{
    label?: string
    accept?: string
    multiple?: boolean
    disabled?: boolean
}>(), { label: '選擇圖片', accept: 'image/*' })
const emit = defineEmits<{ select: [files: File[]] }>()

function onChange(event: Event) {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (files.length) emit('select', files)
}
</script>
