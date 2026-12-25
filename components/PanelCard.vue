<template>
    <component :is="tag" class="min-w-0 rounded-2xl bg-steel-900/60 p-4 text-steel-100 ring-1 ring-steel-500/30">
        <slot />
    </component>
</template>

<script setup lang="ts">
// 後台頁面的資訊卡外框（深色半透明底）
withDefaults(defineProps<{ tag?: string }>(), { tag: 'section' })
</script>
