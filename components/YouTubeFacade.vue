<template>
    <!-- 先只顯示縮圖＋播放鈕，點了才載入 YouTube 播放器（播放器腳本很大，直接嵌入會拖慢頁面）；active 變成 false（例如輪播換頁）時卸載播放器停止播放 -->
    <div class="relative h-full w-full overflow-hidden bg-black">
        <iframe
            v-if="playing"
            class="absolute inset-0 h-full w-full"
            :src="getYouTubeEmbedUrl(videoId)"
            :title="title"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
        />
        <button
            v-else
            type="button"
            class="group absolute inset-0 flex h-full w-full items-center justify-center"
            :aria-label="`播放影片：${title}`"
            @click.stop="playing = true"
        >
            <img class="absolute inset-0 h-full w-full object-contain" :src="getYouTubeThumbnailUrl(videoId)" :alt="title" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
            <span class="relative flex h-14 w-14 items-center justify-center rounded-full bg-acent-600/90 text-white shadow-lg ring-2 ring-white/70 transition-transform group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none">
                <UIcon name="i-heroicons-play-solid" class="ml-1 h-7 w-7" />
            </span>
        </button>
    </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
    videoId: string
    title?: string
    active?: boolean
}>(), {
    title: '模型影片',
    active: true,
})

const playing = ref(false)
watch(() => props.active, active => { if (!active) playing.value = false })
watch(() => props.videoId, () => { playing.value = false })
</script>
