<template>
    <div class="space-y-1">
        <p class="text-xs font-bold" :class="tone.price">活動商品再買 NT$ {{ shortfall.toLocaleString('en-US') }} 即可解鎖加購價</p>
        <div class="h-1.5 overflow-hidden rounded-full" :class="tone.track" role="progressbar" :aria-valuenow="mainAmount" aria-valuemin="0" :aria-valuemax="minMainAmount"
            :aria-label="`活動商品已買 NT$ ${mainAmount.toLocaleString('en-US')}，滿 NT$ ${minMainAmount.toLocaleString('en-US')} 解鎖`">
            <div class="h-full rounded-full transition-[width] motion-reduce:transition-none" :class="tone.bar" :style="{ width: `${percent}%` }" />
        </div>
        <p class="text-xs" :class="tone.muted">已買 NT$ {{ mainAmount.toLocaleString('en-US') }}／滿 NT$ {{ minMainAmount.toLocaleString('en-US') }}</p>
    </div>
</template>

<script setup lang="ts">
import { getAddOnTone, type AddOnTone } from "~/utils/addOnTone"

// 加購活動的解鎖進度：購物車裡的活動商品（原價）小計還沒達最低金額時顯示還差多少
const props = withDefaults(defineProps<{
    mainAmount: number
    minMainAmount: number
    shortfall: number
    tone?: AddOnTone
}>(), { tone: 'page' })

const tone = computed(() => getAddOnTone(props.tone))
const percent = computed(() => props.minMainAmount > 0 ? Math.min(100, Math.round(props.mainAmount / props.minMainAmount * 100)) : 100)
</script>
