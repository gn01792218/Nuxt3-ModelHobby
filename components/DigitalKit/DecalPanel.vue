<template>
    <div class="space-y-4">
        <p v-if="!progress.assembled.length" class="rounded-lg bg-white/5 p-3 text-sm text-steel-200">
            還沒有組裝好的零件，先<button type="button" class="text-ochre-300 underline" @click="emit('goStage', 'build')">去組裝</button>。
        </p>
        <template v-else>
            <div>
                <p class="mb-2 flex items-center justify-between text-sm font-bold text-steel-100">
                    水貼紙
                    <span class="text-xs font-normal text-steel-300">已貼 {{ progress.decals.length }}/{{ KIT_DECALS_MAX }}</span>
                </p>
                <!-- 水貼紙：選一張後點模型表面貼上 -->
                <div class="grid grid-cols-3 gap-2 rounded-xl bg-steel-200/90 p-2">
                    <button
                        v-for="decal in kit.decals"
                        :key="decal.id"
                        type="button"
                        class="flex aspect-[4/3] items-center justify-center rounded-lg p-1.5 ring-2 transition focus-visible:outline-none focus-visible:ring-acent-500 motion-reduce:transition-none"
                        :class="pendingDecal === decal.id ? 'bg-ochre-200 ring-ochre-500' : 'bg-white/60 ring-transparent hover:bg-white'"
                        :aria-pressed="pendingDecal === decal.id"
                        :aria-label="decal.label"
                        :title="decal.label"
                        @click="pendingDecal = pendingDecal === decal.id ? null : decal.id"
                    >
                        <img v-if="thumbnails[decal.id]" :src="thumbnails[decal.id]" alt="" class="max-h-full max-w-full object-contain">
                    </button>
                </div>
            </div>

            <!-- 選取已貼上的水貼：調整大小、角度或撕掉 -->
            <div v-if="selected" class="space-y-3 rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                <p class="text-sm font-bold text-steel-50">{{ decalLabel(selected.decalId) }}・{{ partName(selected.partId) }}</p>
                <label class="block text-sm text-steel-200">
                    大小
                    <URange :model-value="selected.size" :min="kit.decalSize.min" :max="kit.decalSize.max" :step="0.01" class="mt-1" aria-label="水貼大小" @update:model-value="value => emit('updateDecal', selected!.uid, { size: Number(value) })" />
                </label>
                <label class="block text-sm text-steel-200">
                    角度 {{ Math.round(selected.angle) }}°
                    <URange :model-value="selected.angle" :min="-180" :max="180" :step="5" class="mt-1" aria-label="水貼角度" @update:model-value="value => emit('updateDecal', selected!.uid, { angle: Number(value) })" />
                </label>
                <UButton size="sm" color="red" variant="soft" icon="i-heroicons-trash" label="撕掉這張" @click="emit('removeDecal', selected.uid)" />
            </div>
            <p v-else class="text-xs text-steel-300">點已貼上的水貼可以調整大小、角度或撕掉重貼。</p>
            <UButton block color="primary" icon="i-heroicons-arrow-right" trailing label="完成作品" @click="emit('goStage', 'done')" />
        </template>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitPlacedDecal, KitProgress, KitStage } from '~/types/digitalKit'
import { KIT_DECALS_MAX } from '~/utils/digitalKit'
import { createKitDecalCanvas } from '~/utils/kitDecalArt'

// 水貼面板：水貼紙（選一張再點模型表面貼上）＋已貼水貼的大小、角度調整與撕掉
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, selectedDecal: string | null }>()
const emit = defineEmits<{
    updateDecal: [uid: string, patch: Partial<Pick<KitPlacedDecal, 'size' | 'angle'>>]
    removeDecal: [uid: string]
    goStage: [stage: KitStage]
}>()
const pendingDecal = defineModel<string | null>('pendingDecal', { default: null })

const thumbnails = ref<Record<string, string>>({})
onMounted(() => {
    thumbnails.value = Object.fromEntries(props.kit.decals.map(decal => [decal.id, createKitDecalCanvas(decal, 96).toDataURL()]))
})

const selected = computed(() => props.progress.decals.find(decal => decal.uid === props.selectedDecal) ?? null)
const decalLabel = (decalId: string) => props.kit.decals.find(decal => decal.id === decalId)?.label ?? '水貼'
const partName = (partId: string) => props.kit.parts.find(part => part.id === partId)?.name ?? ''
</script>
