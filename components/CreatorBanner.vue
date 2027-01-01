<template>
    <!-- 頻道封面橫幅：固定 16:5，沒上傳時用漸層底 -->
    <div class="relative aspect-[16/5] w-full overflow-hidden bg-gradient-to-r from-main-900 via-steel-900 to-olive-900">
        <img v-if="previewSrc" :src="previewSrc" alt="" class="absolute inset-0 h-full w-full object-cover">
        <NuxtImg
            v-else-if="src"
            :src="src"
            alt=""
            :sizes="sizes"
            :loading="loading"
            format="webp"
            :modifiers="{ rotate: null }"
            class="absolute inset-0 h-full w-full object-cover"
        />
    </div>
</template>

<script setup lang="ts">
// 橫幅是裝飾圖（頻道名稱另外顯示），alt 留空；sizes：圖片實際顯示寬度；loading 預設懶載入，頁面首屏的橫幅傳 eager
const props = withDefaults(defineProps<{
    bannerUrl: string
    sizes: string
    previewSrc?: string //後台預覽剛選的本機圖片，優先顯示
    loading?: 'lazy' | 'eager'
}>(), {
    loading: 'lazy',
})

const { creatorImageSrc } = useCreators()
const src = computed(() => creatorImageSrc(props.bannerUrl))
</script>
