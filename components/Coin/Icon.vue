<template>
    <!-- 模幣圖示：站長在網站設定上傳的圖，沒上傳用預設的 /coin.svg；大小跟著文字（1em），裝飾用不報讀 -->
    <img :src="siteImages.coin" alt="" aria-hidden="true" width="16" height="16" class="inline-block h-[1.1em] w-[1.1em] shrink-0 object-contain align-[-0.15em]">
</template>

<script setup lang="ts">
const { siteImages } = useSiteSettings()
</script>
