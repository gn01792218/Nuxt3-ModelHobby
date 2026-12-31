<template>
    <div class="relative overflow-hidden rounded-2xl bg-gradient-to-b from-steel-800 via-steel-900 to-earth-950 ring-1 ring-white/10">
        <div ref="canvasHost" class="h-[62vh] min-h-[320px] w-full" role="img" :aria-label="`${kit.title} 完成作品 3D 畫面，可拖曳旋轉、雙指或滾輪縮放`" />
        <p v-if="sceneError" class="absolute inset-0 flex items-center justify-center p-6 text-center text-steel-100">{{ sceneError }}</p>
        <UPopover class="absolute right-3 top-3" :popper="{ placement: 'bottom-end' }">
            <UButton size="sm" color="gray" variant="solid" icon="i-heroicons-hand-raised" label="手勢" aria-label="3D 畫面操作手勢" />
            <template #panel>
                <div class="w-72 p-3">
                    <p class="mb-2 text-sm font-bold text-steel-900 dark:text-steel-50">3D 畫面操作</p>
                    <DigitalKitGestureGuide />
                </div>
            </template>
        </UPopover>
        <UButton class="absolute bottom-3 right-3" size="sm" color="gray" variant="solid" icon="i-heroicons-arrows-pointing-in" aria-label="重設視角" @click="scene.resetView()" />
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitProgress } from '~/types/digitalKit'
import { cloneKitProgress } from '~/utils/digitalKit'

// 只能旋轉觀看的完成作品（公開展示頁用），會自動緩慢旋轉
const props = defineProps<{ kit: DigitalKit, progress: KitProgress }>()

const canvasHost = ref<HTMLElement | null>(null)
const scene = useKitScene(canvasHost, () => props.kit, {})
const sceneError = scene.error
watchEffect(() => {
    scene.update({ stage: 'done', progress: cloneKitProgress(props.progress), selectedPart: null, selectedDecal: null, showGhost: false })
})
</script>
