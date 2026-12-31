<template>
    <span v-if="value > 0" class="inline-flex items-center gap-0.5" role="img" :aria-label="`難度 ${value} 顆星（滿分 5 顆）`" :title="`難度 ${value}／5`">
        <span v-if="label" class="mr-1 text-xs" :class="tone === 'dark' ? 'text-steel-200' : 'text-steel-600 dark:text-steel-300'" aria-hidden="true">難度</span>
        <UIcon
            v-for="index in 5"
            :key="index"
            name="i-heroicons-star-20-solid"
            class="h-4 w-4"
            :class="index <= value ? 'text-ochre-400' : tone === 'dark' ? 'text-steel-600' : 'text-steel-300 dark:text-steel-600'"
            aria-hidden="true"
        />
    </span>
</template>

<script setup lang="ts">
// 數位套件的難度（1～5 顆星）；tone 依底色選：dark 用在固定深色的頁面，adaptive 用在跟著淺色/深色模式的彈窗；value 0（已下架的套件）不顯示
withDefaults(defineProps<{ value: number, label?: boolean, tone?: 'dark' | 'adaptive' }>(), { label: true, tone: 'dark' })
</script>
