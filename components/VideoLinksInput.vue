<template>
    <!-- 後台表單的 YouTube 影片欄位：貼網址或影片 ID 加入，只存影片 ID；縮圖列表可左右移調整順序、刪除 -->
    <div class="space-y-2">
        <div class="flex gap-2">
            <UInput
                v-model="input"
                class="flex-1"
                placeholder="貼上 YouTube 影片網址（含 Shorts）"
                :disabled="videos.length >= MAX_VIDEOS"
                @keydown.enter.prevent="addVideo"
            />
            <UButton label="加入" icon="i-heroicons-plus" color="primary" variant="outline" :disabled="!input.trim() || videos.length >= MAX_VIDEOS" @click="addVideo" />
        </div>
        <p v-if="error" class="text-xs text-acent-600 dark:text-acent-300" role="alert">{{ error }}</p>
        <p v-else class="text-xs text-steel-600 dark:text-steel-300">影片需設為「公開」或「不公開」，並允許嵌入；最多 {{ MAX_VIDEOS }} 支，顯示在圖片後面。</p>
        <ul v-if="videos.length" class="flex flex-wrap gap-2">
            <li v-for="(videoId, index) in videos" :key="videoId" class="relative w-40 overflow-hidden rounded bg-black">
                <a :href="getYouTubeWatchUrl(videoId)" target="_blank" rel="noopener noreferrer" class="block" :title="`在 YouTube 開啟 ${videoId}`">
                    <img class="aspect-[16/9] w-full object-cover" :src="getYouTubeThumbnailUrl(videoId)" :alt="`影片 ${index + 1}`" loading="lazy" referrerpolicy="no-referrer" />
                </a>
                <div class="absolute right-1 top-1 flex gap-1">
                    <UButton v-if="index > 0" icon="i-heroicons-arrow-left" size="2xs" color="gray" :aria-label="`影片 ${index + 1} 往前移`" @click="move(index, -1)" />
                    <UButton v-if="index < videos.length - 1" icon="i-heroicons-arrow-right" size="2xs" color="gray" :aria-label="`影片 ${index + 1} 往後移`" @click="move(index, 1)" />
                    <UButton icon="i-heroicons-trash-solid" size="2xs" color="red" :aria-label="`移除影片 ${index + 1}`" @click="remove(index)" />
                </div>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import { MAX_VIDEOS, getYouTubeThumbnailUrl, getYouTubeWatchUrl, parseYouTubeVideoId } from '~/utils/youtube'

// v-model：YouTube 影片 ID 陣列；每次變更都換成新陣列，讓表單的修改偵測（useFormDirty）抓得到
const videos = defineModel<string[]>({ default: () => [] })

const input = ref('')
const error = ref('')

function addVideo() {
    const id = parseYouTubeVideoId(input.value)
    if (!id) {
        error.value = '看不懂這個網址，請貼上 YouTube 影片網址（例如 https://youtu.be/xxxxxxxxxxx）'
        return
    }
    if (videos.value.includes(id)) {
        error.value = '這支影片已經加過了'
        return
    }
    if (videos.value.length >= MAX_VIDEOS) {
        error.value = `最多只能放 ${MAX_VIDEOS} 支影片`
        return
    }
    videos.value = [...videos.value, id]
    input.value = ''
    error.value = ''
}

function remove(index: number) {
    videos.value = videos.value.filter((_, i) => i !== index)
}

function move(index: number, offset: number) {
    const next = [...videos.value]
    const [item] = next.splice(index, 1)
    next.splice(index + offset, 0, item)
    videos.value = next
}

watch(input, () => { error.value = '' })
</script>
