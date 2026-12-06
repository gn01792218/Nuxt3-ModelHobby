<template>
    <!-- 放在列表最後：快捲到時自動觸發 load；同時保留按鈕給鍵盤操作或不支援 IntersectionObserver 的瀏覽器 -->
    <div v-if="hasMore" ref="triggerRef" class="flex justify-center py-6">
        <UButton :label="label" color="primary" variant="outline" @click="emit('load')" />
    </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
    hasMore: boolean
    label?: string
}>(), {
    label: '載入更多',
})
const emit = defineEmits<{ load: [] }>()

const triggerRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

// 提前約一個螢幕高度開始載入，捲動時不會看到空白；載入後若觸發點仍在範圍內（例如螢幕很高），重新觀察再觸發一次
function observe() {
    observer?.disconnect()
    if (!triggerRef.value || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        emit('load')
        //新的一批畫出來後重新觀察：觸發點仍在範圍內會立刻再回報一次
        nextTick(observe)
    }, { rootMargin: '800px 0px' })
    observer.observe(triggerRef.value)
}

onMounted(observe)
watch(triggerRef, observe, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())
</script>
