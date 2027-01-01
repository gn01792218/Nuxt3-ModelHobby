<template>
    <NuxtImg
        class="absolute inset-0 h-full w-full object-cover"
        :class="{ 'opacity-50': isPlaceholder }"
        :loading="loading"
        :modifiers="{rotate: null}"
        format="webp"
        :sizes="sizes"
        :src="imgSrc"
        :alt="isPlaceholder ? '沒有上傳圖片' : alt"
    />
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

// 模型代表圖：src（例如商品實拍照，存在完成資訊 bucket）→ 完成照 → 主圖 → 佔位圖
// finishFallback 為 false 時跳過「模型第一筆完成照」（商品用：src 已是該商品的實拍照或對應完成照，沒有就直接用主圖）
// sizes 傳圖片實際顯示寬度（NuxtImg 的 sizes 語法），圖片 CDN 才會縮圖，不會下載原圖
// loading 預設懶載入（清單卡片）；頁面首屏的主圖（LCP）傳 eager
// 外層需是 relative 且有固定比例的容器
const props = withDefaults(defineProps<{
    model: Pick<Model, 'finish_infos' | 'main_img' | 'name_zh' | 'display_name'>
    sizes: string
    src?: string
    alt?: string
    finishFallback?: boolean
    loading?: 'lazy' | 'eager'
}>(), {
    finishFallback: true,
    loading: 'lazy',
})

const { getModelMainImagePublicUrl, getModelFinishImagePublicUrl } = useMyModelImg()
const alt = computed(() => props.alt ?? getModelDisplayName(props.model))

const finishImg = computed(() => props.src || (props.finishFallback ? props.model.finish_infos?.[0]?.gallery?.[0] : undefined))
const isPlaceholder = computed(() => !finishImg.value && !props.model.main_img)
const imgSrc = computed(() => {
    if (finishImg.value) return getModelFinishImagePublicUrl(finishImg.value)
    if (props.model.main_img) return getModelMainImagePublicUrl(props.model.main_img)
    return '/imagePlaceHolder.jpg'
})
</script>
