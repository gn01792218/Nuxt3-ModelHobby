<template>
    <button
        type="button"
        class="flex-shrink-0 whitespace-nowrap rounded-sm px-4 py-1.5 font-mono text-xs uppercase tracking-widest ring-1 transition-colors sm:text-sm"
        :class="active
            ? 'bg-gradient-to-b from-acent-400 to-acent-600 text-white ring-acent-300/60 shadow-md shadow-acent-500/40'
            : INACTIVE_CLASS[tone]"
        @click="$emit('click')"
    >
        <slot />
    </button>
</template>

<script setup lang="ts">
// tone：dark 給固定深色底的頁面（首頁、商店）；adaptive 給會跟著淺色/深色模式切換的彈窗
withDefaults(defineProps<{
    active?: boolean
    tone?: 'dark' | 'adaptive'
}>(), { tone: 'dark' })
defineEmits<{
    click: []
}>()

const INACTIVE_CLASS = {
    dark: 'bg-white/5 text-white/90 ring-white/20 hover:bg-white/10 hover:text-white',
    adaptive: 'bg-steel-100 text-steel-700 ring-steel-300 hover:bg-steel-200 hover:text-steel-900 dark:bg-white/5 dark:text-white/90 dark:ring-white/20 dark:hover:bg-white/10 dark:hover:text-white',
}
</script>
