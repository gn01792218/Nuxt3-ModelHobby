<template>
    <component
        :is="tag"
        ref="textRef"
        v-bind="$attrs"
        class="truncate-text"
        :style="{ '--touch-lines': touchLines }"
        @mouseenter="showTooltip"
        @mouseleave="hideTooltip"
    >{{ text }}</component>
    <Teleport to="body">
        <div
            v-if="tooltip"
            role="tooltip"
            class="pointer-events-none fixed z-[100] max-w-xs -translate-x-1/2 break-words rounded-md bg-main-950 px-2.5 py-1.5 text-xs font-normal normal-case tracking-normal text-main-50 shadow-lg shadow-black/40 ring-1 ring-main-600"
            :class="tooltip.below ? '' : '-translate-y-full'"
            :style="{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }"
        >{{ text }}</div>
    </Teleport>
</template>

<script setup lang="ts">
// 過長文字截斷：可滑鼠懸停的裝置顯示一行＋刪節號，被截斷時滑鼠移入顯示全文提示框；觸控裝置改成最多 touchLines 行，不顯示提示框
// 提示框 Teleport 到 body 並用 fixed 定位，放在 overflow hidden 或有 transform 的容器（輪播、跑馬燈）裡也不會被裁切
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
    text: string
    tag?: string
    touchLines?: number
}>(), {
    tag: 'p',
    touchLines: 2,
})

const TOOLTIP_GAP = 6
const TOOLTIP_HALF_WIDTH = 160 // 對應 max-w-xs 的一半，避免提示框超出視窗左右
const VIEWPORT_PADDING = 8

const textRef = ref<HTMLElement | null>(null)
const tooltip = ref<{ x: number, y: number, below: boolean } | null>(null)

function showTooltip() {
    const el = textRef.value
    if (!el || !window.matchMedia('(hover: hover)').matches) return
    if (el.scrollWidth <= el.clientWidth) return
    const rect = el.getBoundingClientRect()
    const minX = TOOLTIP_HALF_WIDTH + VIEWPORT_PADDING
    const maxX = window.innerWidth - TOOLTIP_HALF_WIDTH - VIEWPORT_PADDING
    const below = rect.top < 48
    tooltip.value = {
        x: Math.min(Math.max(rect.left + rect.width / 2, minX), Math.max(minX, maxX)),
        y: below ? rect.bottom + TOOLTIP_GAP : rect.top - TOOLTIP_GAP,
        below,
    }
    window.addEventListener('scroll', hideTooltip, { passive: true, once: true, capture: true })
}

function hideTooltip() {
    tooltip.value = null
    window.removeEventListener('scroll', hideTooltip, { capture: true })
}

watch(() => props.text, hideTooltip)
onBeforeUnmount(hideTooltip)
</script>

<style scoped>
.truncate-text {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--touch-lines);
    overflow: hidden;
    overflow-wrap: anywhere;
}

@media (hover: hover) {
    .truncate-text {
        display: block;
        -webkit-line-clamp: none;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
}
</style>
