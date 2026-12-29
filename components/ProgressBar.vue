<template>
    <div class="h-1.5 overflow-hidden rounded-full" :class="trackClass" role="progressbar" :aria-valuenow="value" aria-valuemin="0" :aria-valuemax="max" :aria-label="label">
        <div class="h-full rounded-full transition-[width] motion-reduce:transition-none" :class="barClass" :style="{ width: `${percent}%` }" />
    </div>
</template>

<script setup lang="ts">
// 進度條（加購解鎖、優惠券湊單共用）：value／max 換算寬度，超過 max 以滿格顯示；顏色由呼叫端依底色傳入
const props = defineProps<{
    value: number
    max: number
    label: string //給報讀用的說明，例如「已買 NT$ 288，滿 NT$ 1,000 可用」
    trackClass: string
    barClass: string
}>()

const percent = computed(() => props.max > 0 ? Math.min(100, Math.max(0, Math.round(props.value / props.max * 100))) : 100)
</script>
