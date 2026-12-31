<template>
    <UTabs v-model="selectedIndex" :items="items" :ui="tabsUi" @change="index => emit('change', index)">
        <template #default="{ item }">
            <!-- 標籤太長時換行（最多兩行）而不是擠出格子；數量固定一行 -->
            <span class="flex min-w-0 max-w-full flex-col items-center leading-tight">
                <span class="line-clamp-2 break-words text-center">{{ item.label }}</span>
                <span class="whitespace-nowrap text-xs">({{ item.count ?? '–' }})</span>
            </span>
        </template>
        <template v-for="(_, name) in slots" #[name]="slotData">
            <slot :name="name" v-bind="slotData" />
        </template>
    </UTabs>
</template>

<script setup lang="ts">
// 分頁標籤顯示「名稱＋(數量)」的 UTabs，數量還不知道（例如尚未載入）時傳 null 顯示「–」；其餘 slot（#item 或各分頁具名 slot）原樣轉給 UTabs
// tone：default 跟著淺色/深色模式（後台）；olive 固定軍綠色系，放在前台固定深色的版面（例如商店列表）
const props = withDefaults(defineProps<{
    items: { label: string, count: number | null, slot?: string, [key: string]: unknown }[]
    tone?: 'default' | 'olive'
}>(), { tone: 'default' })
const emit = defineEmits<{ change: [index: number] }>()
const selectedIndex = defineModel<number>({ default: 0 })

const { default: _default, ...slots } = useSlots()

// olive 色系要連深色模式的預設值一起蓋掉，所以 dark: 也寫同一個值
const OLIVE_UI = {
    background: 'bg-olive-950/70 dark:bg-olive-950/70 ring-1 ring-olive-400/20',
    marker: { background: 'bg-olive-600 dark:bg-olive-600' },
    tab: {
        active: 'text-olive-50 dark:text-olive-50',
        inactive: 'text-olive-200 dark:text-olive-200 hover:text-olive-50',
    },
}

// UTabs 每個標籤等寬；手機分頁多或標籤長時縮小字級與內距、允許換行，高度跟著內容長（每格等高），不會擠出格子或超出容器
const tabsUi = computed(() => {
    const olive = props.tone === 'olive' ? OLIVE_UI : undefined
    return {
        list: {
            height: 'h-auto min-h-14',
            ...(olive && { background: olive.background, marker: olive.marker }),
            tab: {
                height: 'h-auto min-h-12 self-stretch py-1',
                padding: 'px-1 sm:px-3',
                size: 'text-xs sm:text-sm',
                ...olive?.tab,
            }
        }
    }
})
</script>
