<template>
    <!-- 頭像選單：會員頁面＋登出。選單項目是一般連結（不是 role=menu），按鈕用 aria-expanded 標示開合 -->
    <!-- 深藍底（main-950）上的文字對比：一般項目 main-50、目前頁面 acent-200、說明文字 main-200，皆 4.5:1 以上 -->
    <div ref="rootRef" class="relative">
        <button ref="buttonRef" type="button" :aria-expanded="open" aria-controls="user-menu-panel" aria-label="會員選單"
            class="flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-sm text-main-50 transition-colors duration-200 hover:bg-main-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
            :class="isMemberActive ? 'bg-acent-300/20 ring-1 ring-inset ring-acent-300/50' : ''" @click="open = !open">
            <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-acent-600 to-acent-800 text-sm font-bold text-main-50"
                aria-hidden="true">{{ initial }}</span>
            <TruncateText :text="displayName" :touch-lines="1" class="hidden max-w-[8rem] font-medium sm:block" />
            <UIcon name="i-heroicons-chevron-down-20-solid" aria-hidden="true"
                class="h-4 w-4 transition-transform duration-200 motion-reduce:transition-none" :class="open ? 'rotate-180' : ''" />
        </button>
        <Transition enter-active-class="transition duration-150 ease-out motion-reduce:transition-none"
            enter-from-class="-translate-y-1 opacity-0" leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
            leave-to-class="-translate-y-1 opacity-0">
            <div v-show="open" id="user-menu-panel"
                class="absolute right-0 top-full z-20 mt-2 w-60 rounded-xl bg-main-950 p-1.5 text-main-50 shadow-xl shadow-main-950/40 ring-1 ring-main-50/10">
                <div class="px-3 pb-2 pt-1.5">
                    <p class="text-xs text-main-200">歡迎回來</p>
                    <TruncateText :text="displayName" :touch-lines="1" class="font-medium" />
                </div>
                <div class="my-1 h-px bg-main-50/10" />
                <ul>
                    <li v-for="link in memberLinks" :key="link.to">
                        <NuxtLink :to="link.to" :aria-current="isActive(link.to) ? 'page' : undefined"
                            class="relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                            :class="isActive(link.to) ? 'bg-acent-300/15 font-medium text-acent-200' : 'hover:bg-main-50/10'"
                            @click="open = false">
                            <!-- 目前頁面：左側豎條＋勾勾，跟主選單的膠囊樣式區隔 -->
                            <span v-if="isActive(link.to)" class="absolute inset-y-1.5 left-0 w-1 rounded-full bg-acent-400" aria-hidden="true" />
                            <UIcon :name="link.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span class="flex-1">{{ link.label }}</span>
                            <UIcon v-if="isActive(link.to)" name="i-heroicons-check-20-solid" class="h-4 w-4 shrink-0" aria-hidden="true" />
                        </NuxtLink>
                    </li>
                </ul>
                <div class="my-1 h-px bg-main-50/10" />
                <button type="button"
                    class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 hover:bg-main-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    @click="onLogout">
                    <UIcon name="i-heroicons-arrow-right-on-rectangle" class="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>登出</span>
                </button>
            </div>
        </Transition>
    </div>
</template>

<script setup lang="ts">
const { user } = useUser()
const { logout } = useAuth()
const { memberLinks, isActive, isMemberActive } = useSiteNav()
const route = useRoute()

const displayName = computed(() => user.value?.user_metadata?.full_name || user.value?.user_metadata?.display_name || '會員')
const initial = computed(() => Array.from(displayName.value.trim())[0]?.toUpperCase() || '會')

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const buttonRef = ref<HTMLButtonElement | null>(null)

function onLogout() {
    open.value = false
    logout()
}

//點選單外面或按 Esc 關閉；Esc 關閉後焦點回到按鈕，鍵盤使用者不會迷路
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
//換頁（含瀏覽器上一頁）時收起選單
watch(() => route.fullPath, () => { open.value = false })
</script>
