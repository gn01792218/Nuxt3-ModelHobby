<template>
    <!-- 洞洞樂音效開關（喇叭按鈕），選擇記在瀏覽器 -->
    <button type="button" :aria-pressed="soundOn" :aria-label="soundOn ? '關閉音效' : '開啟音效'" :title="soundOn ? '關閉音效' : '開啟音效'"
        class="grid h-8 w-8 place-items-center rounded-full bg-earth-800 text-ochre-50 shadow transition-colors hover:bg-earth-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-500 motion-reduce:transition-none"
        @click="toggleSound">
        <UIcon :name="soundOn ? 'i-heroicons-speaker-wave-solid' : 'i-heroicons-speaker-x-mark-solid'" class="h-4 w-4" aria-hidden="true" />
    </button>
</template>

<script setup lang="ts">
const { soundOn, toggleSound } = usePokeSound()
</script>
