<template>
    <!-- 一行文字：放不下時改成跑馬燈（兩份相同文字接在一起無縫循環），放得下或減少動態效果時顯示截斷的一行；畫面上的文字不報讀，報讀文字由呼叫端另外放 -->
    <!-- 滑鼠移入或鍵盤聚焦時暫停：移入文字本身，或移入呼叫端加了 group/marquee 的外層（例如整條連結） -->
    <span ref="viewportRef" class="relative block min-w-0 overflow-hidden whitespace-nowrap" aria-hidden="true">
        <!-- 量文字寬度用，不顯示 -->
        <span ref="measureRef" class="invisible absolute left-0 top-0">{{ text }}</span>
        <span v-if="scrolling"
            class="marquee-track inline-flex hover:[animation-play-state:paused] group-hover/marquee:[animation-play-state:paused] group-focus-visible/marquee:[animation-play-state:paused]"
            :style="{ animationDuration: `${duration}s` }">
            <span class="pr-16">{{ text }}</span>
            <span class="pr-16">{{ text }}</span>
        </span>
        <TruncateText v-else :text="text" tag="span" :touch-lines="1" class="block" />
    </span>
</template>

<script setup lang="ts">
// 跑馬燈文字（全站公告、洞洞樂最近開出的獎共用）：SSR 與量測前先顯示截斷的一行（高度相同，不會跳動）
const props = withDefaults(defineProps<{
    text: string
    pxPerSecond?: number
}>(), { pxPerSecond: 60 })
// cycle：跑完一輪要幾秒（放得下、沒在捲動時是 0），公告列輪播據此等長文字跑完再換下一則
const emit = defineEmits<{ cycle: [seconds: number] }>()

const GAP_PX = 64 // 對應 pr-16，兩份文字之間的間距

const viewportRef = ref<HTMLElement | null>(null)
const measureRef = ref<HTMLElement | null>(null)
const scrolling = ref(false)
const duration = ref(0)
let resizeObserver: ResizeObserver | null = null
let reducedMotion: MediaQueryList | null = null

function updateScrolling() {
    const viewport = viewportRef.value
    const measure = measureRef.value
    if (!viewport || !measure) return
    const textWidth = measure.offsetWidth
    scrolling.value = !reducedMotion?.matches && textWidth > viewport.clientWidth
    duration.value = (textWidth + GAP_PX) / props.pxPerSecond
    emit('cycle', scrolling.value ? duration.value : 0)
}

onMounted(() => {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.addEventListener('change', updateScrolling)
    resizeObserver = new ResizeObserver(updateScrolling)
    if (viewportRef.value) resizeObserver.observe(viewportRef.value)
    watch(() => props.text, async () => {
        await nextTick()
        updateScrolling()
    }, { immediate: true })
})
onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    reducedMotion?.removeEventListener('change', updateScrolling)
})
</script>

<style scoped>
.marquee-track {
    animation: marquee-scroll linear infinite;
}
@keyframes marquee-scroll {
    from { transform: translateX(0); }
    to { transform: translateX(-50%); }
}
@media (prefers-reduced-motion: reduce) {
    .marquee-track { animation: none; }
}
</style>
