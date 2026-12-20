<template>
    <UTabs v-model="selectedIndex" :items="items" :ui="tabsUi" @change="index => emit('change', index)">
        <template #default="{ item }">
            <span class="flex flex-col items-center leading-tight">
                <span>{{ item.label }}</span>
                <span class="text-xs opacity-75">({{ item.count ?? '–' }})</span>
            </span>
        </template>
        <template v-for="(_, name) in slots" #[name]="slotData">
            <slot :name="name" v-bind="slotData" />
        </template>
    </UTabs>
</template>

<script setup lang="ts">
// 分頁標籤顯示「名稱＋(數量)」的 UTabs，數量還不知道（例如尚未載入）時傳 null 顯示「–」；其餘 slot（#item 或各分頁具名 slot）原樣轉給 UTabs
defineProps<{
    items: { label: string, count: number | null, slot?: string, [key: string]: unknown }[]
}>()
const emit = defineEmits<{ change: [index: number] }>()
const selectedIndex = defineModel<number>({ default: 0 })

const { default: _default, ...slots } = useSlots()

const tabsUi = {
    list: {
        height: 'h-14',
        tab: {
            height: 'h-14'
        }
    }
}
</script>
