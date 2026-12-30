<template>
    <span v-if="text" class="inline-flex items-center gap-0.5 whitespace-nowrap text-xs" :class="toneClass" :title="title">
        <UIcon v-if="icon" :name="icon" class="h-3.5 w-3.5" aria-hidden="true" />
        {{ text }}
    </span>
</template>

<script setup lang="ts">
import { getChangePercent } from '~/utils/pageView'

// 跟前一段同長度期間比較的增減（箭頭＋百分比，不只靠顏色）；沒有前期資料（期間為全部）時不顯示，前期為 0 時顯示「新」
const props = defineProps<{
    current: number
    previous: number | null
}>()

const percent = computed(() => props.previous === null ? null : getChangePercent(props.current, props.previous))
const text = computed(() => {
    if (props.previous === null) return ''
    if (percent.value === null) return props.current > 0 ? '新' : ''
    if (percent.value === 0) return '持平'
    return `${percent.value > 0 ? '+' : ''}${percent.value}%`
})
const icon = computed(() => {
    if (!percent.value) return ''
    return percent.value > 0 ? 'i-heroicons-arrow-trending-up' : 'i-heroicons-arrow-trending-down'
})
const toneClass = computed(() => {
    if (percent.value === null || percent.value > 0) return 'text-olive-300'
    return percent.value < 0 ? 'text-acent-300' : 'text-steel-300'
})
const title = computed(() => props.previous === null ? '' : `前期 ${props.previous.toLocaleString('en-US')}`)
</script>
