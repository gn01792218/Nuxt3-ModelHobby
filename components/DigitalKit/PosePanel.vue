<template>
    <div class="space-y-4">
        <p v-if="!jointParts.length" class="rounded-lg bg-white/5 p-3 text-sm text-steel-200">
            裝上可動的零件後就能擺姿勢，先<button type="button" class="text-ochre-300 underline" @click="emit('goStage', 'build')">去組裝</button>。
        </p>
        <template v-else>
            <p class="text-sm text-steel-200">在模型上<span class="font-bold text-ochre-300">直接拖曳</span>可動的零件（左右或上下拖），或用下面的滑桿微調。</p>
            <ul class="space-y-3">
                <li v-for="part in jointParts" :key="part.id" class="rounded-xl p-3 ring-1 transition motion-reduce:transition-none" :class="selectedPart === part.id ? 'bg-ochre-400/15 ring-ochre-300/70' : 'bg-white/5 ring-white/10'">
                    <div class="flex items-center gap-2">
                        <button type="button" class="min-w-0 flex-1 text-left text-sm font-bold text-steel-50" @click="emit('select', part.id)">
                            {{ part.joint!.label }}
                            <span class="font-normal text-steel-300">・{{ part.code }} {{ part.name }}</span>
                        </button>
                        <span class="w-14 shrink-0 text-right font-mono text-sm text-ochre-200" aria-hidden="true">{{ angleOf(part.id) }}°</span>
                    </div>
                    <URange
                        :model-value="angleOf(part.id)"
                        :min="part.joint!.min"
                        :max="part.joint!.max"
                        :step="1"
                        class="mt-2"
                        :aria-label="`${part.joint!.label}角度`"
                        @update:model-value="value => setAngle(part.id, Number(value))"
                    />
                    <div class="mt-1 flex justify-between text-xs text-steel-300">
                        <span>{{ part.joint!.min }}°</span>
                        <button v-if="angleOf(part.id)" type="button" class="text-ochre-300 underline" @click="setAngle(part.id, 0)">回正</button>
                        <span>{{ part.joint!.max }}°</span>
                    </div>
                </li>
            </ul>
            <div class="flex flex-wrap gap-2">
                <UButton size="sm" color="gray" variant="soft" icon="i-heroicons-arrow-uturn-left" label="全部回正" :disabled="!Object.keys(progress.poses).length" @click="emit('resetPoses')" />
            </div>
            <UButton block color="primary" icon="i-heroicons-arrow-right" trailing label="完成，去拍照" @click="emit('goStage', 'done')" />
        </template>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitProgress, KitStage } from '~/types/digitalKit'
import { getKitJointParts } from '~/utils/digitalKit'

// 擺姿勢面板：已裝上、有可動關節的零件各一個滑桿；在 3D 畫面直接拖曳零件也會同步到這裡
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, selectedPart: string | null }>()
const emit = defineEmits<{ select: [partId: string], pose: [partId: string, angle: number], resetPoses: [], goStage: [stage: KitStage] }>()

const jointParts = computed(() => getKitJointParts(props.kit).filter(part => props.progress.assembled.includes(part.id)))
const angleOf = (partId: string) => props.progress.poses[partId] ?? 0
function setAngle(partId: string, angle: number) {
    emit('select', partId)
    emit('pose', partId, angle)
}
</script>
