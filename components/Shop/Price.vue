<template>
    <span class="font-mono font-black text-acent-300" :class="sizeClass">NT$ {{ price.toLocaleString('en-US') }}</span>
</template>

<script setup lang="ts">
// 商品售價顯示（台幣整數元）；xs 用在窄欄小列表
const props = withDefaults(defineProps<{
    price: number
    size?: 'xs' | 'sm' | 'lg'
}>(), {
    size: 'sm'
})

const SIZE_CLASSES = { xs: 'text-sm', sm: 'text-base sm:text-lg', lg: 'text-2xl sm:text-3xl' }
const sizeClass = computed(() => SIZE_CLASSES[props.size])
</script>
