<template>
    <div class="min-w-0">
        <dt class="text-xs text-steel-300">{{ label }}</dt>
        <dd class="mt-0.5 break-words text-sm text-steel-50"><slot>{{ value || '未填' }}</slot></dd>
    </div>
</template>

<script setup lang="ts">
// 資訊卡裡的一組「名稱／內容」，外層用 <dl>；沒有內容時顯示「未填」
defineProps<{
    label: string
    value?: string | number | null
}>()
</script>
