<template>
    <FormSection title="封面圖片" :columns="1">
        <div class="flex flex-wrap items-center gap-4">
            <div class="relative aspect-[4/3] w-40 shrink-0 overflow-hidden rounded-md bg-steel-200 dark:bg-steel-800">
                <img v-if="previewSrc" :src="previewSrc" alt="新封面預覽" class="absolute inset-0 h-full w-full object-contain">
                <NuxtImg v-else-if="currentSrc" :modifiers="{ rotate: null }" format="webp" width="320" :src="currentSrc" alt="目前封面" class="absolute inset-0 h-full w-full object-contain" />
                <span v-else class="absolute inset-0 grid place-items-center text-sm text-steel-600 dark:text-steel-300">沒有封面</span>
            </div>
            <div class="space-y-2">
                <FileInput :label="previewSrc || currentSrc ? '更換圖片' : '選擇圖片'" :disabled="compressing" @select="onSelect" />
                <p v-if="compressing" class="text-xs text-steel-600 dark:text-steel-300" role="status">圖片處理中…</p>
                <UButton v-if="file" size="xs" color="gray" variant="ghost" icon="i-heroicons-arrow-uturn-left" label="取消這次選的圖片" @click="file = null" />
            </div>
        </div>
    </FormSection>
</template>

<script setup lang="ts">
// 模型封面欄位：選圖後先壓縮並預覽，送出時才由呼叫端上傳；compressing 為 true 時不能送出
defineProps<{ currentSrc?: string }>()
const file = defineModel<File | null>({ default: null })
const compressing = defineModel<boolean>('compressing', { default: false })

const { handleCompress } = useUploadImage()
const { sendToast } = useMyToast()

const previewSrc = ref('')
watch(file, (value) => {
    if (previewSrc.value) URL.revokeObjectURL(previewSrc.value)
    previewSrc.value = value ? URL.createObjectURL(value) : ''
}, { immediate: true })
onBeforeUnmount(() => {
    if (previewSrc.value) URL.revokeObjectURL(previewSrc.value)
    compressing.value = false
})

async function onSelect([original]: File[]) {
    compressing.value = true
    try {
        const compressed = original.type.startsWith('image/') ? await handleCompress(original) : null
        if (compressed) file.value = compressed
        else sendToast({ title: '這個檔案無法使用', description: '請選擇圖片檔', color: 'red' })
    } finally {
        compressing.value = false
    }
}
</script>
