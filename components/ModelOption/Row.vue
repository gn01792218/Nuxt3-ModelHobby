<template>
    <li class="flex items-center gap-3 px-4 py-3">
        <div class="min-w-0 flex-1">
            <TruncateText class="font-bold" :class="reserved ? 'text-steel-300' : 'text-steel-100'" :text="name" />
            <p class="text-xs text-steel-300">
                <span v-if="reserved" class="mr-2 rounded bg-steel-700 px-1.5 py-0.5 text-steel-200">系統保留</span>
                {{ usageCount ? `${usageCount} 筆模型使用` : '沒有模型使用' }}
            </p>
        </div>
        <div v-if="!reserved" class="flex shrink-0 items-center gap-1">
            <UButton icon="i-heroicons-arrow-up" size="xs" color="gray" variant="ghost" :aria-label="`將「${name}」往上移`" :disabled="disabled || !canMoveUp" @click="emit('move', -1)" />
            <UButton icon="i-heroicons-arrow-down" size="xs" color="gray" variant="ghost" :aria-label="`將「${name}」往下移`" :disabled="disabled || !canMoveDown" @click="emit('move', 1)" />
            <UButton size="xs" label="改名" color="primary" variant="outline" :disabled="disabled" @click="emit('rename')" />
            <UButton
                size="xs"
                label="刪除"
                color="red"
                variant="outline"
                :disabled="disabled || usageCount > 0"
                :title="usageCount > 0 ? '還有模型使用，不能刪除' : undefined"
                @click="emit('delete')"
            />
        </div>
    </li>
</template>

<script setup lang="ts">
// 模型選項設定頁的一列：名稱、使用數量與排序／改名／刪除按鈕；系統保留選項只顯示、不能操作
defineProps<{
    name: string
    usageCount: number
    reserved?: boolean
    canMoveUp?: boolean
    canMoveDown?: boolean
    disabled?: boolean
}>()
const emit = defineEmits<{ move: [offset: -1 | 1], rename: [], delete: [] }>()
</script>
