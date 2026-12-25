<template>
    <div class="flex items-center gap-1">
        <UPopover class="min-w-0 flex-1" :popper="{ placement: 'bottom-start' }">
            <UButton block color="white" icon="i-heroicons-calendar-days" class="justify-start font-normal" :aria-label="`${label}：${text}`">
                <span :class="{ 'text-steel-600 dark:text-steel-300': !date }">{{ text }}</span>
            </UButton>
            <template #panel="{ close }">
                <VDatePicker :model-value="date" is-required borderless :is-dark="{ selector: ':root', darkClass: 'dark' }" @update:model-value="(value: Date | null) => select(value, close)" />
            </template>
        </UPopover>
        <UButton v-if="date" icon="i-heroicons-x-mark" color="gray" variant="ghost" :aria-label="`清除${label}`" @click="date = null" />
    </div>
</template>

<script setup lang="ts">
// 表單的日期欄位：按鈕顯示目前日期，點了才展開日曆，只能用 X 按鈕清除（清除後為 null）；日曆帶 is-required，避免再點一次已選的日期就被清空
defineProps<{ label: string }>()
const date = defineModel<Date | string | null>()

const { formatDateYYYYMMDD } = useDate()
const text = computed(() => date.value ? formatDateYYYYMMDD(date.value) : '選擇日期')

function select(value: Date | null, close: () => void) {
    date.value = value
    close()
}
</script>
