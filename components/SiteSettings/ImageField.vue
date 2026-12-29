<template>
    <div class="sm:col-span-full">
        <p class="text-sm font-medium text-steel-700 dark:text-steel-200">{{ spec.label }}</p>
        <p class="mb-2 text-xs text-steel-600 dark:text-steel-300">{{ spec.hint }}；PNG、JPG、WebP</p>
        <div class="flex flex-wrap items-center gap-4">
            <!-- 預覽：Logo 放在頁首的深藍底上、分享預覽圖照實際裁切比例顯示 -->
            <div class="relative shrink-0 overflow-hidden rounded-lg ring-1 ring-steel-300 dark:ring-steel-600" :class="PREVIEW_CLASSES[kind]">
                <img v-if="src" :src="src" :alt="`${spec.label}預覽`" class="absolute inset-0 h-full w-full" :class="kind === 'og' ? 'object-cover' : 'object-contain p-1'">
                <span v-else class="absolute inset-0 grid place-items-center px-2 text-center text-xs" :class="kind === 'logo' ? 'text-main-100' : 'text-steel-600 dark:text-steel-300'">{{ emptyText }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <FileInput :label="src ? '更換圖片' : '選擇圖片'" :accept="SITE_IMAGE_ACCEPT" :disabled="disabled || processing" @select="onSelect" />
                <UButton v-if="src" label="移除" color="gray" variant="ghost" icon="i-heroicons-trash" :disabled="disabled || processing" @click="emit('remove')" />
                <span v-if="processing" class="text-xs text-steel-600 dark:text-steel-300" role="status">處理圖片中…</span>
            </div>
        </div>
        <p v-if="error" class="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
    </div>
</template>

<script setup lang="ts">
import { SITE_IMAGE_ACCEPT, SITE_IMAGE_MAX_BYTES, SITE_IMAGE_MIME_TYPES, SITE_IMAGE_SPECS, type SiteImageKind } from '~/utils/siteSetting'

// 網站設定的圖片欄位：選檔時先在前端擋格式、太大的圖自動壓縮到 2MB 內，按彈窗的儲存才上傳；沒有圖時顯示 emptyText（例如會用預設圖示）
const props = defineProps<{
    kind: SiteImageKind
    src: string //目前要顯示的圖（剛選的本機預覽或已存的網址）
    emptyText: string
    disabled?: boolean
}>()
const emit = defineEmits<{ select: [file: File], remove: [] }>()

const PREVIEW_CLASSES: Record<SiteImageKind, string> = {
    logo: 'h-16 w-16 bg-main',
    favicon: 'h-16 w-16 bg-steel-100 dark:bg-steel-800',
    og: 'aspect-[1200/630] w-full max-w-xs bg-steel-100 dark:bg-steel-800',
}

const spec = computed(() => SITE_IMAGE_SPECS[props.kind])
const error = ref('')
const processing = ref(false)
const { compressImg } = useImageCompress()

async function onSelect(files: File[]) {
    const file = files[0]
    error.value = ''
    if (!SITE_IMAGE_MIME_TYPES.includes(file.type)) {
        error.value = '只接受 PNG、JPG、WebP 圖片'
        return
    }
    let result: File = file
    if (file.size > SITE_IMAGE_MAX_BYTES) {
        processing.value = true
        const compressed = await compressImg(file, { maxSizeMB: 1.9, maxWidthOrHeight: 2400, fileType: file.type })
        processing.value = false
        if (!compressed || compressed.size > SITE_IMAGE_MAX_BYTES) {
            error.value = '圖片太大，壓縮後仍超過 2MB，請換一張較小的圖'
            return
        }
        result = new File([compressed], file.name, { type: compressed.type || file.type })
    }
    emit('select', result)
}
</script>
