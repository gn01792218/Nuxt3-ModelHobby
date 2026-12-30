<template>
    <figure class="min-w-0">
        <!-- 圖例：兩條線都在圖例標名稱，顏色不是唯一辨識方式（瀏覽次數實線、訪客虛線） -->
        <ul class="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-steel-200">
            <li v-for="series in SERIES" :key="series.key" class="flex items-center gap-2">
                <svg width="24" height="8" :class="series.textClass" aria-hidden="true"><line x1="0" y1="4" x2="24" y2="4" stroke="currentColor" stroke-width="2" :stroke-dasharray="series.dash" /></svg>
                {{ series.label }}
            </li>
        </ul>
        <div ref="container" class="relative min-h-[220px]" @pointerleave="hoverIndex = null">
            <svg v-if="width" :width="width" :height="HEIGHT" class="block" role="img" :aria-label="ariaLabel">
                <!-- 橫向格線與縱軸刻度 -->
                <g v-for="tick in ticks" :key="tick">
                    <line :x1="PAD.left" :x2="width - PAD.right" :y1="y(tick)" :y2="y(tick)" stroke="currentColor" class="text-steel-700" stroke-width="1" />
                    <text :x="PAD.left - 8" :y="y(tick)" text-anchor="end" dominant-baseline="middle" class="fill-steel-300 text-xs">{{ tick.toLocaleString('en-US') }}</text>
                </g>
                <!-- 橫軸日期：只標幾個點，避免擠在一起 -->
                <text v-for="index in xLabelIndexes" :key="index" :x="x(index)" :y="HEIGHT - 6" :text-anchor="index === 0 ? 'start' : index === data.length - 1 ? 'end' : 'middle'" class="fill-steel-300 text-xs">{{ formatShortDay(data[index].day) }}</text>
                <!-- 滑鼠所在日期的十字線 -->
                <line v-if="hoverIndex !== null" :x1="x(hoverIndex)" :x2="x(hoverIndex)" :y1="PAD.top" :y2="HEIGHT - PAD.bottom" stroke="currentColor" class="text-steel-400" stroke-width="1" />
                <path v-for="series in SERIES" :key="series.key" :d="linePath(series.key)" fill="none" stroke="currentColor" :class="series.textClass" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" :stroke-dasharray="series.dash" />
                <template v-if="hoverIndex !== null">
                    <circle v-for="series in SERIES" :key="series.key" :cx="x(hoverIndex)" :cy="y(data[hoverIndex][series.key])" r="4" fill="currentColor" :class="series.textClass" class="stroke-steel-950" stroke-width="2" />
                </template>
                <!-- 感應區：每一天一整條，比線條本身大，滑鼠或手指碰到就顯示當天數字 -->
                <rect
                    v-for="(_, index) in data"
                    :key="index"
                    :x="x(index) - slotWidth / 2"
                    :y="PAD.top"
                    :width="slotWidth"
                    :height="HEIGHT - PAD.top - PAD.bottom"
                    fill="transparent"
                    @pointerenter="hoverIndex = index"
                    @pointerdown="hoverIndex = index"
                />
            </svg>
            <div
                v-if="hoverIndex !== null"
                class="pointer-events-none absolute top-0 z-10 rounded-md bg-steel-950/95 px-3 py-2 text-xs text-steel-100 shadow-lg ring-1 ring-steel-600"
                :style="tooltipStyle"
            >
                <p class="mb-1 font-bold">{{ formatFullDay(data[hoverIndex].day) }}</p>
                <p v-for="series in SERIES" :key="series.key" class="flex items-center gap-2 whitespace-nowrap">
                    <span class="inline-block h-0.5 w-3" :class="series.bgClass" aria-hidden="true" />
                    {{ series.label }}：{{ data[hoverIndex][series.key].toLocaleString('en-US') }}
                </p>
            </div>
        </div>
    </figure>
</template>

<script setup lang="ts">
import { getNiceAxisMax, type DailyViewStat } from '~/utils/pageView'

// 後台瀏覽統計的每日趨勢圖（瀏覽次數＋訪客兩條線，同一個縱軸，都是次數）；滑鼠移入或點一下顯示當天數字
// 顏色：main-500／acent-500（在深色底通過色弱辨識檢查），另用實線／虛線區分
const props = defineProps<{
    data: DailyViewStat[]
}>()

const SERIES = [
    { key: 'views', label: '瀏覽次數', textClass: 'text-main-500', bgClass: 'bg-main-500', dash: undefined },
    { key: 'visitors', label: '訪客', textClass: 'text-acent-500', bgClass: 'bg-acent-500', dash: '6 4' },
] as const
const HEIGHT = 220
const PAD = { top: 12, right: 12, bottom: 28, left: 44 }
const TICK_COUNT = 5

const container = ref<HTMLElement | null>(null)
const width = ref(0)
const hoverIndex = ref<number | null>(null)
let observer: ResizeObserver | null = null
onMounted(() => {
    if (!container.value) return
    observer = new ResizeObserver(([entry]) => { width.value = Math.floor(entry.contentRect.width) })
    observer.observe(container.value)
})
onBeforeUnmount(() => observer?.disconnect())
//換期間後舊的索引可能超出範圍
watch(() => props.data, () => { hoverIndex.value = null })

const axisMax = computed(() => getNiceAxisMax(Math.max(0, ...props.data.flatMap(row => [row.views, row.visitors]))))
const ticks = computed(() => Array.from({ length: TICK_COUNT + 1 }, (_, index) => axisMax.value / TICK_COUNT * index))
const plotWidth = computed(() => Math.max(0, width.value - PAD.left - PAD.right))
const slotWidth = computed(() => props.data.length > 1 ? plotWidth.value / (props.data.length - 1) : plotWidth.value)

function x(index: number) {
    return props.data.length > 1 ? PAD.left + plotWidth.value * index / (props.data.length - 1) : PAD.left + plotWidth.value / 2
}
function y(value: number) {
    return PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - value / axisMax.value)
}
function linePath(key: 'views' | 'visitors') {
    return props.data.map((row, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(row[key]).toFixed(1)}`).join(' ')
}

// 橫軸標籤：頭、尾與中間平均取幾個
const xLabelIndexes = computed(() => {
    const last = props.data.length - 1
    if (last < 0) return []
    const count = width.value < 480 ? 3 : 5
    return [...new Set(Array.from({ length: count }, (_, index) => Math.round(last * index / (count - 1))))]
})

const tooltipStyle = computed(() => {
    if (hoverIndex.value === null) return {}
    const left = x(hoverIndex.value)
    //靠右半邊時提示框放在十字線左邊，避免超出容器
    return left > width.value / 2
        ? { right: `${width.value - left + 8}px` }
        : { left: `${left + 8}px` }
})

function formatShortDay(day: string) {
    const [, month, date] = day.split('-')
    return `${Number(month)}/${Number(date)}`
}
function formatFullDay(day: string) {
    const weekday = '日一二三四五六'[new Date(`${day}T00:00:00Z`).getUTCDay()]
    return `${day.replaceAll('-', '/')}（${weekday}）`
}

const ariaLabel = computed(() => `近 ${props.data.length} 天每日瀏覽次數與訪客趨勢圖，詳細數字請展開下方表格`)
</script>
