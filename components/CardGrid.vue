<template>
    <!-- 展示用卡片格線（模型卡片、商品卡片）：手機 2 欄、平板 3 欄、桌機 4 欄；間距各尺寸都維持 4px，大螢幕的多餘寬度讓卡片變寬吸收 -->
    <component :is="tag" class="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
        <slot />
    </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
    tag?: string
}>(), {
    tag: 'div',
})
</script>
