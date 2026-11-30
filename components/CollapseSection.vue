<template>
    <div
        class="grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none"
        :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
    >
        <!-- inert：收起時裡面的按鈕/輸入框不能被 Tab 聚焦或點到 -->
        <div class="min-h-0 overflow-hidden" :inert="!open">
            <slot />
        </div>
    </div>
</template>

<script setup lang="ts">
// 可收合區塊：open 控制展開/收起，高度用 grid-template-rows 做過場動畫（減少動態時停用）；標題/切換按鈕由呼叫端自己放
defineProps<{
    open: boolean
}>()
</script>
