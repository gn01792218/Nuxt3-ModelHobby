<template>
    <div class="pointer-events-auto rounded-2xl bg-earth-950/85 p-2 ring-1 ring-white/15 backdrop-blur-sm">
        <div class="mb-1 flex items-center gap-1 px-1 text-xs text-steel-200">
            <UIcon :name="icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
            <slot name="header" />
            <button
                v-if="nextLabel"
                type="button"
                class="ml-auto flex shrink-0 items-center gap-0.5 rounded-full bg-ochre-400 px-2.5 py-1 font-bold text-earth-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300"
                :class="nudge ? 'next-nudge' : ''"
                @click="emit('next')"
            >
                {{ nextLabel }}<UIcon name="i-heroicons-arrow-right-16-solid" class="h-4 w-4" aria-hidden="true" />
            </button>
        </div>
        <slot />
    </div>
</template>

<script setup lang="ts">
// 3D 畫面底部工具列的外框（零件列、色盤、水貼列共用）：標題列左邊是圖示＋header slot，右邊可放前往下一階段的按鈕（nextLabel）
// nudge：這一階段已經做過事，下一階段按鈕閃動光暈提醒可以往下走
defineProps<{ icon: string, nextLabel?: string, nudge?: boolean }>()
const emit = defineEmits<{ next: [] }>()
</script>

<style scoped>
.next-nudge {
    animation: next-nudge 1.4s ease-in-out infinite;
}
@keyframes next-nudge {
    0%, 100% { box-shadow: 0 0 0 0 theme('colors.ochre.400 / 70%'); }
    50% { box-shadow: 0 0 0 7px theme('colors.ochre.400 / 0%'); }
}
@media (prefers-reduced-motion: reduce) {
    .next-nudge { animation: none; }
}
</style>
