<template>
    <div class="pointer-events-auto rounded-2xl bg-earth-950/85 p-2 ring-1 ring-white/15 backdrop-blur-sm">
        <div class="mb-1 flex items-center gap-1 px-1 text-xs text-steel-200">
            <UIcon name="i-heroicons-paint-brush" class="h-4 w-4 shrink-0" aria-hidden="true" />
            <template v-if="selected">
                <span class="shrink-0 font-mono font-bold text-ochre-300">{{ selected.code }}</span>
                <TruncateText :text="selected.name" tag="span" class="min-w-0 flex-1 font-bold text-steel-50" :touch-lines="1" />
                <button type="button" class="shrink-0 rounded-full p-1 text-steel-200 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300" aria-label="取消選取零件" @click="emit('select', null, null)">
                    <UIcon name="i-heroicons-x-mark" class="h-4 w-4" aria-hidden="true" />
                </button>
            </template>
            <TruncateText v-else text="先點模型上的零件，色盤就能用" tag="span" class="min-w-0 flex-1" :touch-lines="1" />
            <button type="button" class="flex shrink-0 items-center gap-0.5 rounded-full bg-ochre-400 px-2.5 py-1 font-bold text-earth-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300" @click="emit('next')">
                去貼水貼<UIcon name="i-heroicons-arrow-right-16-solid" class="h-4 w-4" aria-hidden="true" />
            </button>
        </div>

        <!-- 分色：零件有塗裝區時可以只塗其中一區 -->
        <DigitalKitZoneChips v-if="selected?.zones?.length" class="mb-1.5 px-1" compact :part="selected" :selected-zone="selectedZone" :zone-hex="zoneHex" @select="zoneId => emit('select', selected!.id, zoneId)" />

        <!-- fieldset 預設最小寬度是內容寬度，要 min-w-0 顏色列才會在框內橫向捲動 -->
        <fieldset :disabled="!selected" class="min-w-0 disabled:opacity-50" aria-label="顏色與質感">
            <div class="flex gap-2 overflow-x-auto px-1 py-1.5">
                <DigitalKitPaletteSwatch v-for="color in kit.palette" :key="color.id" compact :color="color" :active="current?.color === color.id" @click="apply(color.id)" />
            </div>
            <div class="flex items-center gap-1.5 px-1" role="group" aria-label="質感">
                <DigitalKitOptionChip v-for="item in KIT_FINISHES" :key="item" compact :active="finish === item" @click="setFinish(item)">{{ KIT_FINISH_LABELS[item] }}</DigitalKitOptionChip>
                <DigitalKitLastPaintButton v-if="canReuse(lastPaint)" class="ml-auto" compact :kit="kit" :paint="lastPaint" @apply="apply(lastPaint.color, lastPaint.finish)" />
                <button
                    type="button"
                    :class="canReuse(lastPaint) ? '' : 'ml-auto'"
                    class="flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 text-xs text-steel-200 ring-1 ring-white/15 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 disabled:opacity-50"
                    :disabled="!ownPaint"
                    :aria-label="selectedZone ? '這一區改回整個零件的顏色' : '還原塑膠原色'"
                    @click="selected && emit('paint', selected.id, selectedZone, null)"
                >
                    <UIcon name="i-heroicons-arrow-uturn-left" class="h-3.5 w-3.5" aria-hidden="true" />還原
                </button>
            </div>
        </fieldset>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitPaint, KitProgress } from '~/types/digitalKit'
import { KIT_FINISHES } from '~/types/digitalKit'
import { KIT_FINISH_LABELS } from '~/utils/digitalKit'

// 3D 畫面底部的色盤（手機用）：點模型選零件（或其中一區）後直接點顏色、質感上色；同色套用到全部等較少用的功能在完整面板
const props = defineProps<{ kit: DigitalKit, progress: KitProgress, selectedPart: string | null, selectedZone: string | null, lastPaint: KitPaint | null }>()
const emit = defineEmits<{
    select: [partId: string | null, zoneId: string | null]
    paint: [partId: string, zoneId: string | null, paint: KitPaint | null]
    next: []
}>()
const { selected, current, ownPaint, finish, zoneHex, apply, setFinish, canReuse } = useKitPaintPicker(props, (partId, zoneId, paint) => emit('paint', partId, zoneId, paint))
</script>
