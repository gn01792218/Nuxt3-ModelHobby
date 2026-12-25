<template>
    <MyFormGroup>
        <div class="mb-1 flex items-center justify-between text-sm">
            <label :for="id" class="text-steel-600 dark:text-steel-300">{{ label }}</label>
            <span class="font-mono text-steel-600 dark:text-steel-300">{{ modelValue }}{{ unit }}</span>
        </div>
        <URange :id="id" :model-value="modelValue" :min="range.min" :max="range.max" :step="step" @update:model-value="(value: number) => emit('update:modelValue', Number(value))" />
    </MyFormGroup>
</template>

<script setup lang="ts">
// 浮水印設定的數值滑桿（顯示目前數值與單位）
withDefaults(defineProps<{
    modelValue: number
    label: string
    unit?: string
    range: { min: number; max: number }
    step?: number
}>(), { unit: '', step: 1 })
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const id = useId()
</script>
