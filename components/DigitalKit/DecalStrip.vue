<template>
    <DigitalKitStripShell icon="i-heroicons-sparkles" :next-label="nextStage?.label" :nudge="count > 0" @next="nextStage && emit('next', nextStage.stage)">
        <template #header>
            <span class="font-bold">水貼紙</span>
            <span class="min-w-0 flex-1 text-steel-300">・已貼 {{ count }}/{{ KIT_DECALS_MAX }}</span>
        </template>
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
    </DigitalKitStripShell>
</template>

<script setup lang="ts">
import type { DigitalKit } from '~/types/digitalKit'
import type { KitStage } from '~/types/digitalKit'
import { KIT_DECALS_MAX, getKitNextStage } from '~/utils/digitalKit'

// 3D 畫面底部的水貼列（手機用）：水貼紙縮圖橫排，點一張再點模型表面貼上；貼上後的調整用畫面上的把手
const props = defineProps<{ kit: DigitalKit, count: number }>()
const emit = defineEmits<{ next: [stage: KitStage] }>()
const pendingDecal = defineModel<string | null>('pendingDecal', { default: null })
const thumbnails = useKitDecalThumbnails(() => props.kit)
const nextStage = computed(() => getKitNextStage(props.kit, 'decal'))
</script>
