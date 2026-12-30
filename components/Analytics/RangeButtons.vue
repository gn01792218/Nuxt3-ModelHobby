<template>
    <div class="flex flex-wrap gap-1" role="group" :aria-label="label">
        <UButton
            v-for="option in options"
            :key="option"
            size="xs"
            color="primary"
            :variant="modelValue === option ? 'solid' : 'outline'"
            :aria-pressed="modelValue === option"
            :label="option ? `近 ${option} 天` : '全部'"
            @click="emit('update:modelValue', option)"
        />
    </div>
</template>

<script setup lang="ts">
// 瀏覽統計的期間切換按鈕（近 N 天，0 代表全部）
defineProps<{
    modelValue: number
    options: readonly number[]
    label: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
</script>
