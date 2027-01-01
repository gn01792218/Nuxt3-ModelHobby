<template>
    <DigitalKitStripShell icon="i-heroicons-hand-raised" :next-label="nextStage?.label" :nudge="Object.keys(progress.poses).length > 0" @next="nextStage && emit('next', nextStage.stage)">
        <template #header>
            <span class="font-bold">擺姿勢</span>
            <span class="min-w-0 flex-1 truncate text-steel-300">・點下面的部位或直接拖模型</span>
        </template>
        <!-- 可動部位：點一下選取（在模型上拖曳零件也會選到它） -->
        <div class="flex gap-1.5 overflow-x-auto px-1 pb-1.5" role="group" aria-label="可動部位">
            <DigitalKitOptionChip v-for="part in jointParts" :key="part.id" compact :active="current?.id === part.id" @click="emit('select', part.id)">
                {{ part.joint!.label }}<span v-if="angleOf(part.id)" class="ml-1 font-mono">{{ angleOf(part.id) }}°</span>
            </DigitalKitOptionChip>
        </div>
        <!-- 選到的部位用滑桿微調 -->
        <div v-if="current" class="flex items-center gap-2 px-1">
            <URange
                :model-value="angleOf(current.id)"
                :min="current.joint!.min"
                :max="current.joint!.max"
                :step="1"
                size="sm"
                class="min-w-0 flex-1"
                :aria-label="`${current.joint!.label}角度`"
                @update:model-value="value => emit('pose', current!.id, Number(value))"
            />
            <span class="w-11 shrink-0 text-right font-mono text-xs text-ochre-200" aria-hidden="true">{{ angleOf(current.id) }}°</span>
            <button
                type="button"
                class="shrink-0 rounded-full px-2 py-1 text-xs text-steel-200 ring-1 ring-white/15 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 disabled:opacity-50"
                :disabled="!angleOf(current.id)"
                @click="emit('pose', current.id, 0)"
            >
                回正
            </button>
        </div>
    </DigitalKitStripShell>
</template>

<script setup lang="ts">
import type { DigitalKit, KitProgress, KitStage } from '~/types/digitalKit'
import { getKitJointParts, getKitNextStage } from '~/utils/digitalKit'

// 3D 畫面底部的擺姿勢工具列（手機用）：可動部位一排小按鈕、選到的部位用滑桿微調；「全部回正」等較少用的功能在完整面板
// 還沒選部位時預設第一個，滑桿一打開就能用
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, selectedPart: string | null }>()
const emit = defineEmits<{ select: [partId: string], pose: [partId: string, angle: number], next: [stage: KitStage] }>()

const jointParts = computed(() => getKitJointParts(props.kit).filter(part => props.progress.assembled.includes(part.id)))
const current = computed(() => jointParts.value.find(part => part.id === props.selectedPart) ?? jointParts.value[0] ?? null)
const angleOf = (partId: string) => Math.round(props.progress.poses[partId] ?? 0)
const nextStage = computed(() => getKitNextStage(props.kit, 'pose'))
</script>
