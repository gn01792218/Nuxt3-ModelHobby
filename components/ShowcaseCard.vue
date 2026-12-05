<template>
    <!-- 前台展示卡片外框（模型卡片、商品卡片共用）：軍綠底、圖片貼齊邊緣、直向排列撐滿格線高度，讓底部按鈕可用 mt-auto 對齊同一列 -->
    <!-- strategy: 'override' 直接取代 Nuxt UI 預設樣式；預設的合併模式會留下 sm:p-6 內距與 dark:bg-gray-900 底色 -->
    <UCard :ui="SHOWCASE_CARD_UI">
        <slot />
    </UCard>
</template>

<script setup lang="ts">
const SHOWCASE_CARD_UI = {
    strategy: 'override',
    base: 'flex h-full flex-col overflow-hidden',
    rounded: 'rounded-md',
    ring: 'ring-1 ring-olive-950',
    background: 'bg-olive-800',
    shadow: 'shadow-lg shadow-black/40',
    divide: '',
    body: { base: 'flex flex-1 flex-col', padding: 'p-0', background: '' },
} as const
</script>
