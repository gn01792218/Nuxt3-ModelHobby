<template>
    <!-- 選取中的水貼：外框＋旋轉、縮放、撕掉三個把手，直接在 3D 畫面上操作（移動是按住水貼拖，由 3D 畫面處理）；疊在提示列與工具列之上 -->
    <div ref="root" class="pointer-events-none absolute inset-0 z-10" aria-label="調整選取的水貼" role="group">
        <div
            class="absolute rounded-full border-2 border-dashed border-ochre-300/90 shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
            :style="{ left: `${screen.x - screen.radius}px`, top: `${screen.y - screen.radius}px`, width: `${screen.radius * 2}px`, height: `${screen.radius * 2}px` }"
            aria-hidden="true"
        />
        <button
            v-for="handle in handles"
            :key="handle.kind"
            type="button"
            class="pointer-events-auto absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full shadow-lg ring-2 focus-visible:outline-none focus-visible:ring-acent-300"
            :class="handle.kind === 'remove' ? 'bg-acent-700 text-white ring-white/70' : 'bg-ochre-400 text-earth-950 ring-earth-950/60'"
            :style="{ left: `${handle.x}px`, top: `${handle.y}px` }"
            :aria-label="handle.label"
            :title="handle.label"
            @pointerdown="startDrag($event, handle.kind)"
            @keydown="onKey($event, handle.kind)"
            @click="handle.kind === 'remove' && emit('remove')"
        >
            <UIcon :name="handle.icon" class="h-5 w-5" aria-hidden="true" />
        </button>
    </div>
</template>

<script setup lang="ts">
import type { KitDecalScreen } from '~/composables/useKitScene'

// 水貼直接操作的把手：旋轉（拖著繞中心轉）、縮放（拖離中心放大、拖近縮小）、撕掉；鍵盤用方向鍵微調
// screen 是 3D 畫面算出的水貼位置（getDecalScreen），size／angle 是目前的值，範圍由套件的 decalSize 決定
// bottomInset：畫面底部被工具列蓋住的高度，把手不會擺進去
const props = withDefaults(defineProps<{ screen: KitDecalScreen, size: number, angle: number, min: number, max: number, bottomInset?: number }>(), { bottomInset: 0 })
const emit = defineEmits<{ update: [patch: { size?: number, angle?: number }], remove: [] }>()

type HandleKind = 'rotate' | 'resize' | 'remove'
// 把手（直徑 36px）離水貼外框至少 GAP，且離中心至少 MIN_DISTANCE：水貼很小時把手不會蓋住水貼（還能按住水貼拖動），三個把手彼此也不重疊
const GAP = 24
const MIN_DISTANCE = 52
// 把手中心離畫面邊緣至少這麼遠（把手半徑＋留白）；上方再讓出提示列
const EDGE = 22
const TOP_EDGE = 56

// 畫面大小：把手超出畫面或進到工具列時往內收
const root = ref<HTMLElement | null>(null)
const bounds = ref({ width: 0, height: 0 })
let observer: ResizeObserver | null = null
onMounted(() => {
    if (!root.value) return
    observer = new ResizeObserver(([entry]) => {
        if (entry) bounds.value = { width: entry.contentRect.width, height: entry.contentRect.height }
    })
    observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
const clamp = (value: number, min: number, max: number) => max < min ? value : Math.min(max, Math.max(min, value))

// 把手的位置跟著水貼的方向：旋轉在水貼上方、縮放在右下、撕掉在左下
const handles = computed(() => {
    const distance = Math.max(props.screen.radius + GAP, MIN_DISTANCE)
    const at = (turn: number) => {
        const radians = (props.screen.upAngle + turn) * Math.PI / 180
        const x = props.screen.x + Math.cos(radians) * distance
        const y = props.screen.y + Math.sin(radians) * distance
        const { width, height } = bounds.value
        if (!width || !height) return { x, y }
        return { x: clamp(x, EDGE, width - EDGE), y: clamp(y, TOP_EDGE, height - props.bottomInset - EDGE) }
    }
    return [
        { kind: 'rotate' as const, icon: 'i-heroicons-arrow-path', label: '旋轉水貼（拖曳，或用左右方向鍵）', ...at(0) },
        { kind: 'resize' as const, icon: 'i-heroicons-arrows-pointing-out', label: '縮放水貼（拖曳，或用上下方向鍵）', ...at(135) },
        { kind: 'remove' as const, icon: 'i-heroicons-x-mark', label: '撕掉這張水貼', ...at(-135) },
    ]
})

const clampSize = (value: number) => Math.round(Math.min(props.max, Math.max(props.min, value)) * 100) / 100
// 角度存 -180～180 的整數
const normalizeAngle = (value: number) => {
    const wrapped = ((Math.round(value) + 180) % 360 + 360) % 360 - 180
    return wrapped === -180 ? 180 : wrapped
}

let drag: { kind: HandleKind, pointerId: number, startSize: number, startAngle: number, startDistance: number, startPointerAngle: number, rect: DOMRect } | null = null

function pointerInfo(event: PointerEvent, rect: DOMRect) {
    const dx = event.clientX - rect.left - props.screen.x
    const dy = event.clientY - rect.top - props.screen.y
    return { distance: Math.max(1, Math.hypot(dx, dy)), angle: Math.atan2(dy, dx) * 180 / Math.PI }
}

function startDrag(event: PointerEvent, kind: HandleKind) {
    if (kind === 'remove' || !event.isPrimary) return
    const target = event.currentTarget as HTMLElement
    const rect = (target.parentElement as HTMLElement).getBoundingClientRect()
    const info = pointerInfo(event, rect)
    drag = { kind, pointerId: event.pointerId, startSize: props.size, startAngle: props.angle, startDistance: info.distance, startPointerAngle: info.angle, rect }
    target.setPointerCapture(event.pointerId)
    target.addEventListener('pointermove', moveDrag)
    target.addEventListener('pointerup', endDrag)
    target.addEventListener('pointercancel', endDrag)
}

function moveDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const info = pointerInfo(event, drag.rect)
    if (drag.kind === 'resize') {
        emit('update', { size: clampSize(drag.startSize * info.distance / drag.startDistance) })
    } else {
        //畫面上順時針轉，水貼也順時針轉（水貼的角度以面向觀看者時逆時針為正）
        emit('update', { angle: normalizeAngle(drag.startAngle - (info.angle - drag.startPointerAngle)) })
    }
}

function endDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const target = event.currentTarget as HTMLElement
    target.removeEventListener('pointermove', moveDrag)
    target.removeEventListener('pointerup', endDrag)
    target.removeEventListener('pointercancel', endDrag)
    drag = null
}

function onKey(event: KeyboardEvent, kind: HandleKind) {
    if (kind === 'rotate' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault()
        emit('update', { angle: normalizeAngle(props.angle + (event.key === 'ArrowLeft' ? 5 : -5)) })
    } else if (kind === 'resize' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault()
        emit('update', { size: clampSize(props.size + (event.key === 'ArrowUp' ? 0.02 : -0.02)) })
    }
}
</script>
