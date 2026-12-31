<template>
    <button
        type="button"
        class="rounded-full ring-2 ring-offset-2 transition focus-visible:outline-none focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="[compact ? 'h-8 w-8 shrink-0 ring-offset-earth-950' : 'aspect-[1/1] ring-offset-steel-900', active ? 'ring-ochre-300' : 'ring-transparent hover:ring-white/40']"
        :style="{ backgroundColor: color.hex }"
        :aria-label="color.name"
        :aria-pressed="active"
        :title="color.name"
        @click="emit('click')"
    />
</template>

<script setup lang="ts">
import type { KitPaletteColor } from '~/types/digitalKit'

// 色盤的一格色票：面板裡撐滿格線，3D 畫面上的色盤用 compact 固定大小橫排
defineProps<{ color: KitPaletteColor, active: boolean, compact?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>
