<template>
    <!-- 導覽分組（後台選單、後台側邊欄共用）：分組標題＋以標題命名的清單，清單項目用 default slot -->
    <!-- 分組標題 main-200 在 main-900／main-950 底上對比 4.5:1 以上 -->
    <div>
        <p :id="id" class="px-3 text-xs font-bold tracking-wider text-main-200" :class="labelClass">{{ label }}</p>
        <ul :aria-labelledby="id" :class="listClass">
            <slot />
        </ul>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    id: string //分組標題的 id，同一頁要唯一
    label: string
    labelClass?: string
    listClass?: string
}>()
</script>
