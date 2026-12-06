<template>
    <div>
        <div
            ref="contentEl"
            class="overflow-hidden"
            :style="expanded ? undefined : { maxHeight: `${collapsedRem}rem`, ...(overflowing ? FADE_STYLE : {}) }"
            :inert="!expanded && overflowing ? true : undefined"
        >
            <slot />
        </div>
        <button
            v-if="overflowing"
            type="button"
            class="mt-2 inline-flex items-center gap-1 text-sm font-bold text-acent-300 hover:text-acent-200"
            :aria-expanded="expanded"
            @click="expanded = !expanded"
        >
            {{ expanded ? '收起' : '展開全文' }}
            <UIcon :name="expanded ? 'i-heroicons-chevron-up' : 'i-heroicons-chevron-down'" aria-hidden="true" />
        </button>
    </div>
</template>

<script setup lang="ts">
// 內容過長時先收起：超過 collapsedRem 高度才顯示「展開全文」，收起時底部淡出、裡面的連結不可聚焦（inert）
// SSR 先以收起高度輸出避免版面跳動，掛載後才量測是否真的超過
const props = withDefaults(defineProps<{
    collapsedRem?: number
}>(), { collapsedRem: 12 })

const FADE_STYLE = { maskImage: 'linear-gradient(to bottom, black 65%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent)' }
const contentEl = ref<HTMLElement | null>(null)
const expanded = ref(false)
const overflowing = ref(false)

function measure() {
    const el = contentEl.value
    if (!el || expanded.value) return
    overflowing.value = el.scrollHeight > el.clientHeight + 1
}

let observer: ResizeObserver | null = null
onMounted(() => {
    measure()
    observer = new ResizeObserver(measure)
    if (contentEl.value) {
        observer.observe(contentEl.value)
        //內容（例如描述裡的圖片）載入後高度會變，觀察第一層子元素
        Array.from(contentEl.value.children).forEach(child => observer!.observe(child))
    }
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.collapsedRem, () => nextTick(measure))
</script>
