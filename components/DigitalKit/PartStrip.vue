<template>
    <div class="pointer-events-auto rounded-2xl bg-earth-950/85 p-2 ring-1 ring-white/15 backdrop-blur-sm">
        <p class="mb-1 flex items-center gap-1 px-1 text-xs font-bold text-steel-200">
            <UIcon name="i-heroicons-cube" class="h-4 w-4" aria-hidden="true" />零件列
            <span class="font-normal text-steel-300">・按住拖到模型上，或點一下再點發光處</span>
        </p>
        <p v-if="!parts.length" class="px-1 py-3 text-center text-sm text-steel-200">{{ emptyText }}</p>
        <TransitionGroup v-else tag="ul" name="strip" class="flex gap-2 overflow-x-auto pb-1" aria-label="已剪下、還沒裝上的零件">
            <li v-for="part in parts" :key="part.id" class="shrink-0">
                <button
                    type="button"
                    class="strip-item relative flex w-20 flex-col items-center rounded-xl p-1 ring-2 transition focus-visible:outline-none focus-visible:ring-acent-300 motion-reduce:transition-none sm:w-24"
                    :class="[
                        selectedPart === part.id ? 'bg-ochre-400/25 ring-ochre-300' : part.id === targetId ? 'strip-target bg-white/10 ring-ochre-300/80' : 'bg-white/5 ring-white/10 hover:bg-white/10',
                        draggingId === part.id ? 'opacity-30' : '',
                        blockers[part.id] ? 'opacity-60' : '',
                    ]"
                    :aria-pressed="selectedPart === part.id"
                    :aria-label="`${part.code} ${part.name}${blockers[part.id] ? `（${blockers[part.id]}）` : '，可以裝上'}`"
                    @pointerdown="onPointerDown($event, part.id)"
                    @click="onClick(part.id)"
                >
                    <img v-if="thumbs[part.id]" :src="thumbs[part.id]" alt="" class="pointer-events-none h-14 w-14 select-none object-contain sm:h-16 sm:w-16" draggable="false">
                    <span v-else class="h-14 w-14 rounded-lg sm:h-16 sm:w-16" :style="{ backgroundColor: runnerColor(part.runner) }" aria-hidden="true" />
                    <span class="mt-0.5 flex w-full items-center justify-center gap-1 text-xs">
                        <span class="font-mono font-bold text-ochre-300">{{ part.code }}</span>
                        <UIcon v-if="blockers[part.id]" name="i-heroicons-lock-closed" class="h-3.5 w-3.5 text-steel-300" aria-hidden="true" />
                    </span>
                    <TruncateText :text="part.name" tag="span" class="block w-full text-center text-xs text-steel-50" :touch-lines="1" />
                    <span v-if="stepPartIds.includes(part.id)" class="absolute -right-1 -top-1 rounded bg-main-500 px-1 text-xs text-white">這一步</span>
                </button>
            </li>
        </TransitionGroup>
    </div>
</template>

<script setup lang="ts">
import type { DigitalKit, KitPart } from '~/types/digitalKit'

// 3D 畫面底部的零件列：已剪下、還沒裝上的零件縮圖；按住拖到模型上安裝（拖曳的跟隨與放下由工作台處理），點一下是選取
// 滑鼠移動超過幾個像素就算拖曳；觸控要往上拖才算（左右滑是捲動零件列）
const props = defineProps<{
    kit: DigitalKit
    parts: KitPart[]
    thumbs: Record<string, string>
    blockers: Record<string, string | null> // 現在不能裝的原因
    targetId: string | null // 引導下一步要裝的零件
    stepPartIds: string[]
    selectedPart: string | null
    draggingId: string | null
    emptyText: string
}>()
const emit = defineEmits<{
    select: [partId: string]
    dragStart: [payload: { partId: string, pointerId: number, clientX: number, clientY: number, rect: DOMRect }]
}>()

const DRAG_THRESHOLD = 8
let pending: { partId: string, pointerId: number, x: number, y: number, type: string, target: HTMLElement } | null = null
let dragged = false

const runnerColor = (runnerId: string) => props.kit.runners.find(runner => runner.id === runnerId)?.color

function onPointerDown(event: PointerEvent, partId: string) {
    if (!event.isPrimary || event.button > 0) return
    dragged = false
    pending = { partId, pointerId: event.pointerId, x: event.clientX, y: event.clientY, type: event.pointerType, target: event.currentTarget as HTMLElement }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', clear)
    window.addEventListener('pointercancel', clear)
}

function onPointerMove(event: PointerEvent) {
    if (!pending || event.pointerId !== pending.pointerId) return
    const dx = event.clientX - pending.x
    const dy = event.clientY - pending.y
    const isDrag = pending.type === 'mouse'
        ? Math.hypot(dx, dy) > DRAG_THRESHOLD
        : -dy > DRAG_THRESHOLD && Math.abs(dy) > Math.abs(dx)
    if (!isDrag) return
    dragged = true
    emit('dragStart', { partId: pending.partId, pointerId: pending.pointerId, clientX: event.clientX, clientY: event.clientY, rect: pending.target.getBoundingClientRect() })
    clear()
}

function clear() {
    pending = null
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', clear)
    window.removeEventListener('pointercancel', clear)
}

function onClick(partId: string) {
    //拖曳結束時瀏覽器還是會送 click，不要當成選取
    if (dragged) {
        dragged = false
        return
    }
    emit('select', partId)
}

onBeforeUnmount(clear)
</script>

<style scoped>
/* 觸控只讓瀏覽器處理左右捲動，往上拖交給零件拖曳 */
.strip-item {
    touch-action: pan-x;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
}

/* 剛剪下的零件從上方飛進零件列 */
.strip-enter-active {
    transition: transform 0.45s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.3s;
}
.strip-enter-from {
    transform: translateY(-48px) scale(0.5);
    opacity: 0;
}
.strip-leave-active {
    transition: transform 0.25s, opacity 0.25s;
}
.strip-leave-to {
    transform: translateY(-24px) scale(0.6);
    opacity: 0;
}

/* 下一步要裝的零件：外框呼吸閃爍 */
.strip-target {
    animation: strip-pulse 1.2s ease-in-out infinite;
}
@keyframes strip-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgb(240 196 25 / 0.55); }
    50% { box-shadow: 0 0 0 6px rgb(240 196 25 / 0); }
}

@media (prefers-reduced-motion: reduce) {
    .strip-enter-active, .strip-leave-active { transition: none; }
    .strip-target { animation: none; }
}
</style>
