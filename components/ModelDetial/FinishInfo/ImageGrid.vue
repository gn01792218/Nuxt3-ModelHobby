<template>
    <div v-if="images.length">
        <h4 class="mb-2 text-sm font-medium text-steel-200">{{ title }}（{{ images.length }}）</h4>
        <ul class="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            <li v-for="(img, index) in images" :key="img">
                <a :href="getModelFinishImagePublicUrl(img)" target="_blank" rel="noopener noreferrer"
                    class="relative block aspect-[1/1] overflow-hidden rounded-lg bg-steel-950 ring-1 ring-steel-500/30 transition hover:ring-acent-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    :aria-label="`開新分頁看${title}第 ${index + 1} 張`">
                    <NuxtImg loading="lazy" :modifiers="{ rotate: null }" format="webp" sizes="140px sm:25vw lg:200px" class="absolute inset-0 h-full w-full object-cover" :src="getModelFinishImagePublicUrl(img)" :alt="`${title}第 ${index + 1} 張`" />
                </a>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
// 完成資訊的圖片縮圖列，點了開新分頁看原圖；沒有圖片時整段不顯示
defineProps<{
    title: string
    images: string[]
}>()
const { getModelFinishImagePublicUrl } = useMyModelImg()
</script>
