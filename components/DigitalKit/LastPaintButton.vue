<template>
    <button
        type="button"
        class="flex shrink-0 items-center gap-1.5 rounded-full font-bold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="compact ? 'bg-white/5 px-2 py-1 text-xs text-steel-100 ring-white/15 hover:bg-white/10' : 'bg-steel-100 px-3 py-1.5 text-sm text-steel-800 ring-steel-300 hover:bg-white'"
        :aria-label="`套用上一個顏色：${label}`"
        :title="`套用上一個顏色：${label}`"
        @click="emit('apply')"
    >
        <span class="h-4 w-4 shrink-0 rounded-full ring-1 ring-white/50" :style="{ backgroundColor: color?.hex }" aria-hidden="true" />
        {{ compact ? '上一個' : `套用上一個：${label}` }}
    </button>
</template>

<script setup lang="ts">
import type { DigitalKit, KitPaint } from '~/types/digitalKit'
import { KIT_FINISH_LABELS } from '~/utils/digitalKit'

// 「套用上一個顏色」：把上一次塗的顏色＋質感套到目前選到的範圍，連續塗好幾個同色零件時不用再找色票；compact 是 3D 畫面色盤用的小尺寸
const props = defineProps<{ kit: DigitalKit, paint: KitPaint, compact?: boolean }>()
const emit = defineEmits<{ apply: [] }>()
const color = computed(() => props.kit.palette.find(item => item.id === props.paint.color) ?? null)
const label = computed(() => `${color.value?.name ?? ''}・${KIT_FINISH_LABELS[props.paint.finish]}`)
</script>
