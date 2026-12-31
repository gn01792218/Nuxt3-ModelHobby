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
            <div v-if="selected?.zones?.length">
                <p class="mb-2 text-sm font-bold text-steel-100">塗裝範圍</p>
                <DigitalKitZoneChips :part="selected" :selected-zone="selectedZone" :zone-hex="zoneHex" @select="zoneId => emit('select', selected!.id, zoneId)" />
            </div>

            <fieldset :disabled="!selectedPart" class="space-y-4 disabled:opacity-50" aria-label="顏色與質感">
                <div>
                    <p class="mb-2 text-sm font-bold text-steel-100">顏色</p>
                    <div class="grid grid-cols-8 gap-1.5">
                        <DigitalKitPaletteSwatch v-for="color in kit.palette" :key="color.id" :color="color" :active="current?.color === color.id" @click="apply(color.id)" />
                    </div>
                </div>
                <div>
                    <p class="mb-2 text-sm font-bold text-steel-100">質感</p>
                    <div class="flex flex-wrap gap-2">
                        <DigitalKitOptionChip v-for="item in KIT_FINISHES" :key="item" :active="finish === item" @click="setFinish(item)">{{ KIT_FINISH_LABELS[item] }}</DigitalKitOptionChip>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2">
                    <DigitalKitLastPaintButton v-if="canReuse(lastPaint)" :kit="kit" :paint="lastPaint" @apply="apply(lastPaint.color, lastPaint.finish)" />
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
import type { DigitalKit, KitPaint, KitProgress, KitStage } from '~/types/digitalKit'
import { KIT_FINISHES } from '~/types/digitalKit'
import { KIT_FINISH_LABELS } from '~/utils/digitalKit'

// 上色面板：選零件（點模型或下拉選單）→ 選塗裝範圍（整個零件或其中一區）→ 選顏色與質感
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, selectedPart: string | null, selectedZone: string | null, lastPaint: KitPaint | null }>()
const emit = defineEmits<{
    select: [partId: string | null, zoneId: string | null]
    paint: [partId: string, zoneId: string | null, paint: KitPaint | null]
    paintAll: [paint: KitPaint]
    goStage: [stage: KitStage]
}>()

const { assembledParts, selected, current, ownPaint, finish, zoneHex, apply, setFinish, canReuse } = useKitPaintPicker(props, (partId, zoneId, paint) => emit('paint', partId, zoneId, paint))
</script>
