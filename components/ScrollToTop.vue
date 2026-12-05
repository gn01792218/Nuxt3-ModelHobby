<template>
  <!-- 未捲動時整顆移出畫面並隱藏（invisible 也讓它無法被 Tab 聚焦），捲過門檻才滑入；改位置或尺寸時同步檢查 layouts/default.vue 的底部留白是否還夠 -->
  <button
    type="button"
    aria-label="回到頂端"
    :class="[
      isVisible ? 'translate-x-0 opacity-100' : 'invisible translate-x-[calc(100%+2rem)] opacity-0',
      'fixed bottom-4 right-4 z-[10] flex items-center justify-center rounded-full bg-main-600 p-3 text-white shadow-lg transition-all duration-500 ease-in-out motion-reduce:transition-none',
    ]"
    @click="scrollToTop"
  >
    <UIcon name="i-heroicons-arrow-up-16-solid" class="h-5 w-5" />
  </button>
</template>

<script setup lang="ts">
const SHOW_AFTER_SCROLL_Y = 250
const isVisible = ref(false)

function handleScroll() {
  isVisible.value = window.scrollY > SHOW_AFTER_SCROLL_Y
}

function scrollToTop() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
}

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>
