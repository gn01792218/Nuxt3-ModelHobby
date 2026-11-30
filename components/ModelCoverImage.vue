<template>
    <NuxtImg
        v-if="src"
        class="absolute inset-0 h-full w-full object-cover"
        loading="lazy"
        :modifiers="{rotate: null}"
        format="webp"
        :src="getModelFinishImagePublicUrl(src)"
        :alt="alt"
    />
    <NuxtImg
        v-else-if="finishFallback && model.finish_infos?.[0]?.gallery?.[0]"
        class="absolute inset-0 h-full w-full object-cover"
        loading="lazy"
        :modifiers="{rotate: null}"
        format="webp"
        :src="getModelFinishImagePublicUrl(model.finish_infos[0].gallery[0])"
        :alt="alt"
    />
    <NuxtImg
        v-else-if="model.main_img"
        class="absolute inset-0 h-full w-full object-cover"
        loading="lazy"
        :modifiers="{rotate: null}"
        format="webp"
        :src="getModelMainImagePublicUrl(model.main_img)"
        :alt="alt"
    />
    <NuxtImg
        v-else
        class="absolute inset-0 h-full w-full object-cover opacity-50"
        loading="lazy"
        :modifiers="{rotate: null}"
        src="/imagePlaceHolder.jpg"
        format="webp"
        alt="沒有上傳圖片"
    />
</template>

<script setup lang="ts">
import { type Model } from "~/types/model"

// 模型代表圖：src（例如商品實拍照，存在完成資訊 bucket）→ 完成照 → 主圖 → 佔位圖
// finishFallback 為 false 時跳過「模型第一筆完成照」（商品用：src 已是該商品的實拍照或對應完成照，沒有就直接用主圖）
// 外層需是 relative 且有固定比例的容器
const props = withDefaults(defineProps<{
    model: Pick<Model, 'finish_infos' | 'main_img' | 'name_zh' | 'display_name'>
    src?: string
    alt?: string
    finishFallback?: boolean
}>(), {
    finishFallback: true,
})

const { getModelMainImagePublicUrl, getModelFinishImagePublicUrl } = useMyModelImg()
const alt = computed(() => props.alt ?? getModelDisplayName(props.model))
</script>
