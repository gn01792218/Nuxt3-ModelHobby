<template>
    <!-- 頁首下拉選單（頭像選單、後台選單共用）：選單項目是一般連結（不是 role=menu），按鈕用 aria-expanded 標示開合 -->
    <!-- 深藍底（main-950）上的文字對比：一般項目 main-50、目前頁面 acent-200、說明文字 main-200，皆 4.5:1 以上 -->
    <div ref="rootRef" class="relative">
        <button ref="buttonRef" type="button" :aria-expanded="open" :aria-controls="panelId" :aria-label="label"
            class="flex items-center gap-2 rounded-full text-sm text-main-50 transition-colors duration-200 hover:bg-main-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
            :class="[buttonClass, active ? 'bg-acent-300/20 ring-1 ring-inset ring-acent-300/50' : '']" @click="open = !open">
            <slot name="button" />
            <!-- 手機頁首第一列空間有限，不顯示箭頭（開合狀態仍由 aria-expanded 提供） -->
            <UIcon name="i-heroicons-chevron-down-20-solid" aria-hidden="true"
                class="hidden h-4 w-4 transition-transform sm:block duration-200 motion-reduce:transition-none" :class="open ? 'rotate-180' : ''" />
        </button>
        <Transition enter-active-class="transition duration-150 ease-out motion-reduce:transition-none"
            enter-from-class="-translate-y-1 opacity-0" leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
            leave-to-class="-translate-y-1 opacity-0">
            <div v-show="open" :id="panelId" :class="panelClass ?? 'absolute right-0 top-full mt-2 w-60'"
                class="z-20 rounded-xl bg-main-950 p-1.5 text-main-50 shadow-xl shadow-main-950/40 ring-1 ring-main-50/10">
                <slot :close="close" />
            </div>
        </Transition>
    </div>
</template>

<script setup lang="ts">
// 點選單外面、按 Esc、換頁（含瀏覽器上一頁）時收起；選單內容用 default slot，點連結後呼叫 slot 的 close
defineProps<{
    label: string //按鈕的 aria-label
    panelId: string //選單面板的 id（給 aria-controls）
    active?: boolean //目前頁面在這個選單裡時按鈕亮起
    buttonClass?: string //按鈕的形狀與內距
    panelClass?: string //面板的定位與寬度，預設靠按鈕右側往下展開、寬 w-60
}>()

const route = useRoute()
const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const buttonRef = ref<HTMLButtonElement | null>(null)

function close() {
    open.value = false
}

//Esc 關閉後焦點回到按鈕，鍵盤使用者不會迷路
function onPointerDown(event: PointerEvent) {
    if (!rootRef.value?.contains(event.target as Node)) open.value = false
}
function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open.value) return
    open.value = false
    buttonRef.value?.focus()
}
onMounted(() => {
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('keydown', onKeydown)
})
watch(() => route.fullPath, close)
</script>
