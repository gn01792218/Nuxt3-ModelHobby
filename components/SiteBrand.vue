<template>
    <span class="flex items-center gap-2.5">
        <!-- 有上傳 Logo 就取代預設的粉紅方塊圖示；圖片是裝飾，站名由外層連結的 aria-label 報讀 -->
        <img v-if="logoSrc" :src="logoSrc" alt="" width="36" height="36" class="h-9 w-9 shrink-0 rounded-xl object-contain">
        <span v-else class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-acent-600 to-acent-800 shadow-md shadow-acent-950/30">
            <UIcon name="i-heroicons-cube-transparent" class="h-5 w-5" aria-hidden="true" />
        </span>
        <span class="leading-tight" aria-hidden="true">
            <span class="block text-base font-bold tracking-wide">
                {{ title }}<template v-if="title && accent">&nbsp;</template><span v-if="accent" class="text-acent-300">{{ accent }}</span>
            </span>
            <span v-if="subtitle" class="block text-xs tracking-[0.3em] text-main-200">{{ subtitle }}</span>
        </span>
    </span>
</template>

<script setup lang="ts">
// 頁首的網站 Logo＋主標（前段＋粉紅重點段）＋副標；頁首與後台「網站設定」的預覽共用，文字放在深藍底上
defineProps<{
    title: string
    accent: string
    subtitle: string
    logoSrc?: string //Logo 網址或選檔後的預覽，空值用預設圖示
}>()
</script>
