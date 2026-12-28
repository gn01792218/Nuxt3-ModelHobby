<template>
    <span>
        <button type="button" class="inline-flex items-center gap-1 text-xs underline" :class="tone === 'modal' ? 'text-main-700 hover:text-main-900 dark:text-main-300 dark:hover:text-main-200' : 'text-main-300 hover:text-main-200'" @click="open = true">
            <UIcon name="i-heroicons-information-circle" class="h-4 w-4" aria-hidden="true" /> 加購規則
        </button>
        <ShopAddOnRulesModal v-model="open" />
    </span>
</template>

<script setup lang="ts">
// 「加購規則」連結：點了開規則彈窗；tone 決定連結顏色（頁面固定深色底，彈窗跟著淺色/深色模式）
withDefaults(defineProps<{ tone?: 'page' | 'modal' }>(), { tone: 'page' })
const open = ref(false)
</script>
