<template>
    <div class="sm:col-span-full">
        <p class="text-sm font-medium text-steel-700 dark:text-steel-200">{{ spec.label }}</p>
        <p class="mb-2 text-xs text-steel-600 dark:text-steel-300">{{ spec.hint }}；PNG、JPG、WebP</p>
        <div class="flex flex-wrap items-center gap-4">
            <!-- 預覽：照實際顯示的底色與比例（previewClass 由呼叫端決定） -->
            <div class="relative shrink-0 overflow-hidden ring-1 ring-steel-300 dark:ring-steel-600" :class="previewClass">
                <img v-if="src" :src="src" :alt="`${spec.label}預覽`" class="absolute inset-0 h-full w-full" :class="cover ? 'object-cover' : 'object-contain p-1'">
                <span v-else class="absolute inset-0 grid place-items-center px-2 text-center text-xs" :class="emptyClass">{{ emptyText }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <FileInput :label="src ? '更換圖片' : '選擇圖片'" :accept="MANAGED_IMAGE_ACCEPT" :disabled="disabled || processing" @select="onSelect" />
                <UButton v-if="src" label="移除" color="gray" variant="ghost" icon="i-heroicons-trash" :disabled="disabled || processing" @click="emit('remove')" />
                <span v-if="processing" class="text-xs text-steel-600 dark:text-steel-300" role="status">處理圖片中…</span>
            </div>
        </div>
        <p v-if="error" class="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
    </div>
</template>

<script setup lang="ts">
import { MANAGED_IMAGE_ACCEPT, MANAGED_IMAGE_MAX_BYTES, MANAGED_IMAGE_MIME_TYPES, type ManagedImageSpec } from '~/utils/managedImage'

// 由 server 轉檔的圖片欄位（網站設定、作者頻道）：選檔時先在前端擋格式、太大的圖自動壓縮到 2MB 內，按彈窗的儲存才上傳；沒有圖時顯示 emptyText
withDefaults(defineProps<{
    spec: Pick<ManagedImageSpec, 'label' | 'hint'>
    src: string //目前要顯示的圖（剛選的本機預覽或已存的網址）
    emptyText: string
    previewClass: string //預覽框的尺寸、比例、圓角與底色
    cover?: boolean //預覽用 object-cover（會裁切的圖，例如橫幅、分享預覽圖）
    emptyClass?: string
    disabled?: boolean
}>(), {
    emptyClass: 'text-steel-600 dark:text-steel-300',
})
const emit = defineEmits<{ select: [file: File], remove: [] }>()

const error = ref('')
const processing = ref(false)
const { compressImg } = useImageCompress()

async function onSelect(files: File[]) {
    const file = files[0]
    error.value = ''
    if (!MANAGED_IMAGE_MIME_TYPES.includes(file.type)) {
        error.value = '只接受 PNG、JPG、WebP 圖片'
        return
    }
    let result: File = file
    if (file.size > MANAGED_IMAGE_MAX_BYTES) {
        processing.value = true
        const compressed = await compressImg(file, { maxSizeMB: 1.9, maxWidthOrHeight: 2400, fileType: file.type })
        processing.value = false
        if (!compressed || compressed.size > MANAGED_IMAGE_MAX_BYTES) {
            error.value = '圖片太大，壓縮後仍超過 2MB，請換一張較小的圖'
            return
        }
        result = new File([compressed], file.name, { type: compressed.type || file.type })
    }
    emit('select', result)
}
</script>
