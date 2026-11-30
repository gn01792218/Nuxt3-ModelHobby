<template>
    <span class="font-mono font-black text-acent-300" :class="sizeClass">NT$ {{ price.toLocaleString('en-US') }}</span>
</template>

<script setup lang="ts">
// 商品售價顯示（台幣整數元）
const props = withDefaults(defineProps<{
    price: number
    size?: 'sm' | 'lg'
}>(), {
    size: 'sm'
})

const sizeClass = computed(() => props.size === 'lg' ? 'text-2xl sm:text-3xl' : 'text-base sm:text-lg')
</script>
