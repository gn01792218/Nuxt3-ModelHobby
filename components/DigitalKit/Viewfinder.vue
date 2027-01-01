<template>
    <!-- 觀景窗範圍就是拍出來的照片範圍（整個 3D 畫面），框線不會出現在照片裡 -->
    <div class="pointer-events-none absolute inset-0" aria-hidden="true">
        <!-- 三分線：幫忙構圖 -->
        <div class="absolute inset-3 grid grid-cols-3 grid-rows-3">
            <span v-for="cell in 9" :key="cell" class="border-white/10" :class="[cell % 3 ? 'border-r' : '', cell <= 6 ? 'border-b' : '']" />
        </div>
        <!-- 四角對焦框 -->
        <span class="absolute left-3 top-3 h-8 w-8 rounded-tl-lg border-l-[3px] border-t-[3px] border-white/85" />
        <span class="absolute right-3 top-3 h-8 w-8 rounded-tr-lg border-r-[3px] border-t-[3px] border-white/85" />
        <span class="absolute bottom-3 left-3 h-8 w-8 rounded-bl-lg border-b-[3px] border-l-[3px] border-white/85" />
        <span class="absolute bottom-3 right-3 h-8 w-8 rounded-br-lg border-b-[3px] border-r-[3px] border-white/85" />
        <!-- 中央對焦點 -->
        <span class="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ochre-300/70" />
        <span class="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ochre-300/80" />
    </div>

    <!-- 快門：像相機 App 的白色圓形按鈕 -->
    <!-- 整列不接收點擊，只有快門本身能點，右下角的重設視角、音效按鈕與轉動模型不受影響 -->
    <div class="pointer-events-none absolute inset-x-0 bottom-5 flex flex-col items-center gap-1.5">
        <button
            type="button"
            class="group pointer-events-auto grid h-[4.5rem] w-[4.5rem] place-items-center rounded-full border-4 border-white bg-white/15 shadow-xl backdrop-blur-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-acent-300 motion-reduce:transition-none"
            aria-label="按下快門，拍一張完成圖"
            @click="shoot"
        >
            <span class="h-14 w-14 rounded-full bg-white transition group-hover:scale-95 group-active:scale-90 motion-reduce:transition-none" />
        </button>
        <span class="rounded-full bg-earth-950/80 px-2.5 py-0.5 text-xs font-bold text-steel-50">拍照</span>
    </div>

    <!-- 按下快門的閃光 -->
    <div v-if="flashing" class="flash pointer-events-none absolute inset-0 bg-white" aria-hidden="true" />
</template>

<script setup lang="ts">
// 完成階段的拍照模式：3D 畫面疊上相機觀景窗（四角對焦框、三分線、對焦點）與快門按鈕；使用者自己轉到喜歡的角度再按快門，拍好後由工作台顯示照片預覽
const emit = defineEmits<{ shoot: [] }>()

const flashing = ref(false)
let flashTimer: ReturnType<typeof setTimeout> | undefined
function shoot() {
    emit('shoot')
    flashing.value = true
    clearTimeout(flashTimer)
    flashTimer = setTimeout(() => { flashing.value = false }, 350)
}
onBeforeUnmount(() => clearTimeout(flashTimer))
</script>

<style scoped>
.flash {
    animation: flash 0.35s ease-out forwards;
}
@keyframes flash {
    from { opacity: 0.85; }
    to { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
    .flash { animation: none; opacity: 0; }
}
</style>
