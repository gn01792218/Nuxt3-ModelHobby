<template>
    <!-- 頻道頭像：圓形，沒上傳時顯示名稱第一個字 -->
    <span class="relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-main-800 font-black text-main-50 ring-2 ring-steel-950" :class="sizeClass">
        <img v-if="previewSrc" :src="previewSrc" :alt="`${creator.name}的頭像`" class="absolute inset-0 h-full w-full object-cover">
        <NuxtImg
            v-else-if="src"
            :src="src"
            :alt="`${creator.name}的頭像`"
            :sizes="sizes"
            loading="lazy"
            format="webp"
            :modifiers="{ rotate: null }"
            class="absolute inset-0 h-full w-full object-cover"
        />
        <span v-else aria-hidden="true">{{ creator.name.slice(0, 1) }}</span>
    </span>
</template>

<script setup lang="ts">
import type { CreatorSummary } from '~/utils/creator'

// sizeClass：外框尺寸與字級（例如 h-24 w-24 text-3xl）；sizes：圖片實際顯示寬度
const props = defineProps<{
    creator: Pick<CreatorSummary, 'name' | 'avatarUrl'>
    sizeClass: string
    sizes: string
    previewSrc?: string //後台預覽剛選的本機圖片，優先顯示
}>()

const { creatorImageSrc } = useCreators()
const src = computed(() => creatorImageSrc(props.creator.avatarUrl))
</script>
