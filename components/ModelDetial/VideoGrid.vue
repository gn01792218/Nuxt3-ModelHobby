<template>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="(videoId, index) in videoIds" :key="videoId" class="aspect-[16/9] overflow-hidden rounded-lg">
            <YouTubeFacade :video-id="videoId" :title="`${title} ${index + 1}`" />
        </div>
    </div>
</template>

<script setup lang="ts">
const props = defineProps<{
    videos: string[]
    title: string //影片的無障礙標題前綴（後面接序號）
}>()
const videoIds = computed(() => [...new Set(props.videos)])
</script>
