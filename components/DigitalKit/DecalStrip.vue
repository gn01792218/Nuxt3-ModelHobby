<template>
    <div class="pointer-events-auto rounded-2xl bg-earth-950/85 p-2 ring-1 ring-white/15 backdrop-blur-sm">
        <div class="mb-1 flex items-center gap-1 px-1 text-xs text-steel-200">
            <UIcon name="i-heroicons-sparkles" class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span class="font-bold">水貼紙</span>
            <span class="min-w-0 flex-1 text-steel-300">・已貼 {{ count }}/{{ KIT_DECALS_MAX }}</span>
            <button type="button" class="flex shrink-0 items-center gap-0.5 rounded-full bg-ochre-400 px-2.5 py-1 font-bold text-earth-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300" @click="emit('next')">
                完成作品<UIcon name="i-heroicons-arrow-right-16-solid" class="h-4 w-4" aria-hidden="true" />
            </button>
        </div>
        <ul class="flex gap-2 overflow-x-auto pb-1" aria-label="水貼紙，選一張再點模型表面貼上">
            <li v-for="decal in kit.decals" :key="decal.id" class="shrink-0">
                <button
                    type="button"
                    class="flex h-14 w-[4.5rem] items-center justify-center rounded-xl p-1.5 ring-2 transition focus-visible:outline-none focus-visible:ring-acent-300 motion-reduce:transition-none"
                    :class="pendingDecal === decal.id ? 'bg-ochre-200 ring-ochre-400' : 'bg-steel-200/90 ring-transparent hover:bg-steel-100'"
                    :aria-pressed="pendingDecal === decal.id"
                    :aria-label="decal.label"
                    :title="decal.label"
                    :disabled="count >= KIT_DECALS_MAX"
                    @click="pendingDecal = pendingDecal === decal.id ? null : decal.id"
                >
                    <img v-if="thumbnails[decal.id]" :src="thumbnails[decal.id]" alt="" class="max-h-full max-w-full object-contain">
                </button>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit } from '~/types/digitalKit'
import { KIT_DECALS_MAX } from '~/utils/digitalKit'

// 3D 畫面底部的水貼列（手機用）：水貼紙縮圖橫排，點一張再點模型表面貼上；貼上後的調整用畫面上的把手
const props = defineProps<{ kit: DigitalKit, count: number }>()
const emit = defineEmits<{ next: [] }>()
const pendingDecal = defineModel<string | null>('pendingDecal', { default: null })
const thumbnails = useKitDecalThumbnails(() => props.kit)
</script>
