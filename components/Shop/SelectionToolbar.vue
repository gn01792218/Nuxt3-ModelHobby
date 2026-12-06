<template>
    <!-- 上架管理列表的多選工具列：全選此分頁、已選數量、清除勾選，右側動作按鈕由 slot 帶入 -->
    <div class="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-steel-900/60 p-3 text-sm text-steel-100">
        <UCheckbox
            :model-value="allSelected"
            :indeterminate="partlySelected"
            :disabled="disabled"
            label="全選此分頁"
            @update:model-value="(checked: boolean) => emit('toggle', checked)"
        />
        <span>已選 {{ count }} 筆</span>
        <UButton v-if="count" size="xs" label="清除勾選" color="gray" variant="ghost" @click="emit('clear')" />
        <div class="ml-auto">
            <slot />
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    allSelected: boolean
    partlySelected: boolean
    disabled: boolean
    count: number
}>()
const emit = defineEmits<{
    toggle: [checked: boolean]
    clear: []
}>()
</script>
