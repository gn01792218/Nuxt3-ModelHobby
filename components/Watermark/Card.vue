<template>
    <!-- 浮水印設定頁的一組浮水印：示意圖＋名稱，編輯以外的操作收在「⋯」選單 -->
    <article class="flex flex-col overflow-hidden rounded-lg border bg-steel-900" :class="watermark.isDefault ? 'border-main-400' : 'border-steel-700'">
        <WatermarkPreviewCanvas :src="sampleSrc" :setting="watermark" :position="watermark.position" :alt="`浮水印「${watermark.name}」預覽`" />
        <div class="flex grow flex-col gap-2 p-3">
            <div class="flex items-start gap-2">
                <TruncateText :text="watermark.name" class="min-w-0 grow font-bold text-steel-100" />
                <UBadge v-if="watermark.isDefault" color="primary" variant="subtle" size="xs" label="預設" class="shrink-0" />
            </div>
            <p class="text-xs text-steel-300">{{ summary }}</p>
            <p v-if="!isWatermarkReady(watermark)" class="text-xs text-acent-300">{{ watermark.mode === WatermarkMode.Text ? '尚未輸入文字' : '尚未上傳 Logo' }}，上傳圖片時不會列出</p>
            <div class="mt-auto flex items-center gap-2 pt-1">
                <UButton icon="i-heroicons-pencil-square" color="primary" variant="soft" size="sm" label="編輯" :disabled="disabled" class="grow justify-center" @click="emit('edit')" />
                <UDropdown :items="menuItems" :popper="{ placement: 'bottom-end' }" :disabled="disabled">
                    <UButton icon="i-heroicons-ellipsis-horizontal" color="gray" variant="outline" size="sm" :disabled="disabled" :aria-label="`浮水印「${watermark.name}」的其他操作`" />
                </UDropdown>
            </div>
        </div>
    </article>
</template>

<script setup lang="ts">
import { WatermarkMode, type Watermark } from '~/types/watermark'
import { isWatermarkReady, WATERMARK_POSITION_OPTIONS } from '~/utils/watermark'

const props = defineProps<{
    watermark: Watermark
    sampleSrc: string
    canCopy: boolean //已達數量上限時不能複製
    disabled?: boolean //頁面有操作進行中
}>()
const emit = defineEmits<{ edit: [], copy: [], setDefault: [], delete: [] }>()

const summary = computed(() => {
    const content = props.watermark.mode === WatermarkMode.Text ? '文字' : 'Logo'
    const placement = props.watermark.tile ? '平鋪' : WATERMARK_POSITION_OPTIONS.find(option => option.value === props.watermark.position)?.label ?? ''
    return `${content}・${placement}`
})

//預設那組不能刪、本來就是預設，兩個項目停用
const menuItems = computed(() => [[
    { label: '複製', icon: 'i-heroicons-document-duplicate', disabled: !props.canCopy, click: () => emit('copy') },
    { label: '設為預設', icon: 'i-heroicons-star', disabled: props.watermark.isDefault, click: () => emit('setDefault') },
    { label: '刪除', icon: 'i-heroicons-trash', disabled: props.watermark.isDefault, click: () => emit('delete') },
]])
</script>
