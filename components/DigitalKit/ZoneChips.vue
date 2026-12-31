<template>
    <div class="flex gap-1.5" :class="compact ? 'overflow-x-auto pb-0.5' : 'flex-wrap gap-2'" role="group" aria-label="塗裝範圍">
        <DigitalKitOptionChip :active="!selectedZone" :compact="compact" @click="emit('select', null)">整個零件</DigitalKitOptionChip>
        <DigitalKitOptionChip v-for="zone in part.zones" :key="zone.id" :active="selectedZone === zone.id" :compact="compact" @click="emit('select', zone.id)">
            <span class="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle ring-1 ring-white/40" :style="{ backgroundColor: zoneHex(zone.id) }" aria-hidden="true" />{{ zone.name }}
        </DigitalKitOptionChip>
    </div>
</template>

<script setup lang="ts">
import type { KitPart } from '~/types/digitalKit'

// 塗裝範圍：整個零件或其中一區（前面的圓點是那一區目前的顏色）；面板與 3D 畫面上的色盤共用
defineProps<{ part: KitPart, selectedZone: string | null, zoneHex: (zoneId: string) => string | undefined, compact?: boolean }>()
const emit = defineEmits<{ select: [zoneId: string | null] }>()
</script>
