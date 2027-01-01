<template>
    <div class="coach-tip pointer-events-auto relative flex max-w-[18rem] items-start gap-2 rounded-xl bg-steel-50 px-3 py-2 text-earth-950 shadow-xl ring-2 ring-ochre-400" role="status">
        <UIcon name="i-heroicons-light-bulb-solid" class="mt-0.5 h-4 w-4 shrink-0 text-ochre-600" aria-hidden="true" />
        <p class="min-w-0 flex-1 text-sm font-bold leading-snug">{{ text }}</p>
        <button type="button" class="-mr-1 shrink-0 rounded-full px-1.5 py-0.5 text-xs text-steel-700 underline hover:bg-steel-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-400" @click="emit('dismiss')">
            知道了
        </button>
        <!-- 指向要操作的地方的小尖角 -->
        <span v-if="pointer !== 'none'" class="absolute h-3 w-3 rotate-45 bg-steel-50" :class="POINTER_CLASSES[pointer]" aria-hidden="true" />
    </div>
</template>

<script setup lang="ts">
// 邊做邊教的提示泡泡：某個動作第一次出現時疊在要操作的位置旁邊，做過一次或按「知道了」就不再出現（規則見 utils/digitalKit 的 getKitCoachTipId）
// pointer：尖角朝向要操作的地方（down 指向下方的工具列或模型、right 指向桌機右側的面板）
withDefaults(defineProps<{ text: string, pointer?: 'down' | 'right' | 'none' }>(), { pointer: 'down' })
const emit = defineEmits<{ dismiss: [] }>()

const POINTER_CLASSES = {
    down: '-bottom-1.5 left-1/2 -translate-x-1/2',
    right: '-right-1.5 top-1/2 -translate-y-1/2',
}
</script>

<style scoped>
/* 出現時彈一下，之後輕輕浮動吸引注意 */
.coach-tip {
    animation: coach-in 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), coach-float 2.4s ease-in-out 0.35s infinite;
}
@keyframes coach-in {
    from { transform: translateY(8px) scale(0.9); opacity: 0; }
    to { transform: none; opacity: 1; }
}
@keyframes coach-float {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-4px); }
}
@media (prefers-reduced-motion: reduce) {
    .coach-tip { animation: none; }
}
</style>
