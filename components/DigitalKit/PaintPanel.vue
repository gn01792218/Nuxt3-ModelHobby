<template>
    <div class="space-y-4">
        <p v-if="!assembledParts.length" class="rounded-lg bg-white/5 p-3 text-sm text-steel-200">
            還沒有組裝好的零件，先<button type="button" class="text-ochre-300 underline" @click="emit('goStage', 'build')">去組裝</button>。
        </p>
        <template v-else>
            <USelect
                :model-value="selectedPart ?? ''"
                :options="[{ value: '', label: '點模型或從這裡選零件' }, ...assembledParts.map(part => ({ value: part.id, label: `${part.code} ${part.name}` }))]"
                aria-label="要上色的零件"
                @update:model-value="value => emit('select', value || null, null)"
            />

            <!-- 分色：零件有塗裝區時可以只塗其中一區 -->
            <div v-if="selected?.zones?.length" role="group" aria-label="塗裝範圍">
                <p class="mb-2 text-sm font-bold text-steel-100">塗裝範圍</p>
                <div class="flex flex-wrap gap-2">
                    <ToggleChip :active="!selectedZone" @click="emit('select', selected.id, null)">整個零件</ToggleChip>
                    <ToggleChip v-for="zone in selected.zones" :key="zone.id" :active="selectedZone === zone.id" @click="emit('select', selected.id, zone.id)">
                        <span class="mr-1 inline-block h-2.5 w-2.5 rounded-full ring-1 ring-white/40 align-middle" :style="{ backgroundColor: zoneHex(zone.id) }" aria-hidden="true" />{{ zone.name }}
                    </ToggleChip>
                </div>
            </div>

            <fieldset :disabled="!selectedPart" class="space-y-4 disabled:opacity-50" aria-label="顏色與質感">
                <div>
                    <p class="mb-2 text-sm font-bold text-steel-100">顏色</p>
                    <div class="grid grid-cols-8 gap-1.5">
                        <button
                            v-for="color in kit.palette"
                            :key="color.id"
                            type="button"
                            class="aspect-[1/1] rounded-full ring-2 ring-offset-2 ring-offset-steel-900 transition focus-visible:outline-none focus-visible:ring-acent-300 motion-reduce:transition-none"
                            :class="current?.color === color.id ? 'ring-ochre-300' : 'ring-transparent hover:ring-white/40'"
                            :style="{ backgroundColor: color.hex }"
                            :aria-label="color.name"
                            :aria-pressed="current?.color === color.id"
                            :title="color.name"
                            @click="apply(color.id, finish)"
                        />
                    </div>
                </div>
                <div>
                    <p class="mb-2 text-sm font-bold text-steel-100">質感</p>
                    <div class="flex flex-wrap gap-2">
                        <ToggleChip v-for="item in KIT_FINISHES" :key="item" :active="finish === item" @click="setFinish(item)">{{ KIT_FINISH_LABELS[item] }}</ToggleChip>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2">
                    <UButton size="sm" color="gray" variant="soft" icon="i-heroicons-arrow-uturn-left" :label="selectedZone ? '這一區改回整個零件的顏色' : '還原塑膠原色'" :disabled="!ownPaint" @click="selectedPart && emit('paint', selectedPart, selectedZone, null)" />
                    <UButton size="sm" color="gray" variant="soft" icon="i-heroicons-squares-2x2" label="同色套用到全部零件" :disabled="!current" @click="current && emit('paintAll', current)" />
                </div>
            </fieldset>
            <p class="text-xs text-steel-300">點模型時會直接選到點到的那一區；護目鏡、眼睛、燈等部分是另外的顏色，不會被蓋掉。</p>
            <UButton block color="primary" icon="i-heroicons-arrow-right" trailing label="去貼水貼" @click="emit('goStage', 'decal')" />
        </template>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitFinish, KitPaint, KitProgress, KitStage } from '~/types/digitalKit'
import { KIT_FINISHES } from '~/types/digitalKit'
import { KIT_FINISH_LABELS, getKitPaint, kitPaintKey } from '~/utils/digitalKit'

// 上色面板：選零件（點模型或下拉選單）→ 選塗裝範圍（整個零件或其中一區）→ 選顏色與質感
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, selectedPart: string | null, selectedZone: string | null }>()
const emit = defineEmits<{
    select: [partId: string | null, zoneId: string | null]
    paint: [partId: string, zoneId: string | null, paint: KitPaint | null]
    paintAll: [paint: KitPaint]
    goStage: [stage: KitStage]
}>()

const assembledParts = computed(() => props.kit.parts.filter(part => props.progress.assembled.includes(part.id)))
const selected = computed(() => props.kit.parts.find(part => part.id === props.selectedPart) ?? null)
// 選到的範圍實際顯示的塗裝（一區沒自己塗時沿用整個零件的）與它自己塗的
const current = computed(() => props.selectedPart ? getKitPaint(props.progress.paints, props.selectedPart, props.selectedZone) : null)
const ownPaint = computed(() => props.selectedPart ? props.progress.paints[kitPaintKey(props.selectedPart, props.selectedZone)] ?? null : null)
//選到的範圍已上色時沿用它的質感，新的範圍沿用上一次選的質感
const lastFinish = ref<KitFinish>('matte')
const finish = computed(() => current.value?.finish ?? lastFinish.value)

function zoneHex(zoneId: string) {
    const part = selected.value
    if (!part) return undefined
    const paint = getKitPaint(props.progress.paints, part.id, zoneId)
    return paint ? props.kit.palette.find(color => color.id === paint.color)?.hex : props.kit.runners.find(runner => runner.id === part.runner)?.color
}

function apply(color: string, value: KitFinish) {
    if (!props.selectedPart) return
    lastFinish.value = value
    emit('paint', props.selectedPart, props.selectedZone, { color, finish: value })
}
function setFinish(value: KitFinish) {
    lastFinish.value = value
    if (current.value) apply(current.value.color, value)
}
</script>
