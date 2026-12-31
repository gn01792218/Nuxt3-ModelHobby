<template>
    <ToggleChip v-if="!compact" :active="active" :aria-pressed="active" @click="emit('click')">
        <slot />
    </ToggleChip>
    <button
        v-else
        type="button"
        class="shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
        :class="active ? 'bg-ochre-400 text-earth-950 ring-ochre-300' : 'bg-white/5 text-steel-100 ring-white/15 hover:bg-white/10'"
        :aria-pressed="active"
        @click="emit('click')"
    >
        <slot />
    </button>
</template>

<script setup lang="ts">
// 工作台的選項標籤（塗裝範圍、質感）：面板用 ToggleChip，3D 畫面上的色盤用 compact 小尺寸
defineProps<{ active: boolean, compact?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>
