<template>
    <div role="group" :aria-label="label" class="inline-grid grid-cols-3 gap-1">
        <button
            v-for="option in WATERMARK_POSITION_OPTIONS"
            :key="option.value"
            type="button"
            class="h-7 w-7 rounded-sm ring-1 transition-colors"
            :class="option.value === modelValue ? 'bg-acent-500 ring-acent-300' : 'bg-white/5 ring-white/20 hover:bg-white/15'"
            :aria-label="option.label"
            :aria-pressed="option.value === modelValue"
            :title="option.label"
            @click="emit('update:modelValue', option.value)"
        />
    </div>
</template>

<script setup lang="ts">
import type { WatermarkPosition } from '~/types/watermark'
import { WATERMARK_POSITION_OPTIONS } from '~/utils/watermark'

withDefaults(defineProps<{
    modelValue: WatermarkPosition | null
    label?: string
}>(), { label: '浮水印位置' })
const emit = defineEmits<{ 'update:modelValue': [value: WatermarkPosition] }>()
</script>
