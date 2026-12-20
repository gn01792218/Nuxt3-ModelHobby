<template>
    <!-- 圖片清理頁的檔案卡片（疑似廢圖、垃圾區共用）：點整張卡片切換勾選，勾選框保留給鍵盤操作 -->
    <div
        class="cursor-pointer overflow-hidden rounded-lg border bg-steel-900 transition-colors"
        :class="selected ? 'border-main-400 ring-2 ring-main-400' : 'border-steel-700'"
        @click="onCardClick"
    >
        <div class="relative aspect-square bg-steel-800">
            <NuxtImg :src="url" :alt="item.key" sizes="45vw sm:200px" loading="lazy" class="absolute inset-0 h-full w-full object-cover" />
            <UCheckbox
                class="absolute left-2 top-2 rounded bg-steel-900/80 p-1"
                :model-value="selected"
                :aria-label="`選取 ${item.key}`"
                @update:model-value="emit('toggle')"
            />
        </div>
        <div class="space-y-1 p-2 text-xs text-steel-200">
            <TruncateText :text="item.key" :touch-lines="1" class="font-mono" />
            <p>{{ bucketLabel }}・{{ formatFileSize(item.size) }}</p>
            <slot />
        </div>
    </div>
</template>

<script setup lang="ts">
import type { R2CleanupObject } from '~/composables/api/useR2CleanupAPI'
import { StorageBucket } from '~/types/storage'
import { formatFileSize } from '~/utils/r2Cleanup'
import { isInteractiveClick } from '~/utils/isInteractiveClick'

const props = defineProps<{
    item: R2CleanupObject
    selected: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()

const { getR2ObjectPublicUrl } = useS3()
const url = computed(() => getR2ObjectPublicUrl(props.item.bucket, props.item.key))
const bucketLabel = computed(() => props.item.bucket === StorageBucket.images ? '模型圖片' : '完成照／商品圖')

function onCardClick(event: MouseEvent) {
    if (isInteractiveClick(event)) return
    emit('toggle')
}
</script>
