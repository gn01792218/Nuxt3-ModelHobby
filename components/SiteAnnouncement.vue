<template>
    <!-- 滑鼠移入或鍵盤聚焦在公告列時暫停輪播 -->
    <div v-if="current" ref="root" role="region" aria-label="網站公告" class="relative h-9 overflow-hidden sm:h-10" :class="TONE_CLASSES[current.tone]"
        @pointerenter="hovering = true" @pointerleave="hovering = false" @focusin="focused = true" @focusout="onFocusOut">
        <!-- 流光：斜向亮帶定時掃過（裝飾）；減少動態效果時不顯示 -->
        <span class="announcement-shine pointer-events-none absolute inset-y-0 -left-1/3 w-1/3" aria-hidden="true" />
        <!-- 固定一行：圖示、文字、按鈕排成一組置中；文字放不下時文字區撐到最寬並改成跑馬燈（滑鼠移入或鍵盤聚焦時暫停）；右側留出關閉（與下一則）按鈕的位置 -->
        <div class="relative flex h-full items-center justify-center pl-4 text-sm font-bold sm:pl-14 sm:text-base" :class="multiple ? 'pr-20 sm:pr-24' : 'pr-12 sm:pr-14'">
            <!-- 換一則時只重建內容（跑馬燈重新量寬度）；右側按鈕不在裡面，按了之後焦點留在按鈕上 -->
            <div :key="`${current.key}-${index}`" class="flex min-w-0 items-center gap-2">
                <CoinIcon v-if="current.coinIcon" class="announcement-icon !h-5 !w-5 shrink-0 sm:!h-6 sm:!w-6" />
                <UIcon v-else :name="TONE_ICONS[current.tone]" class="announcement-icon h-5 w-5 shrink-0 sm:h-6 sm:w-6" aria-hidden="true" />
                <!-- 有連結時文字與右側按鈕是同一個連結（鍵盤只停一次），按鈕固定不跟著跑馬燈移動 -->
                <component :is="safeLink ? linkTag : 'div'" v-bind="safeLink ? linkAttrs : {}"
                    class="group group/marquee flex min-w-0 items-center gap-2 focus-visible:outline-none">
                    <!-- 報讀只讀一次全文與按鈕文字；畫面上的文字（跑馬燈會有兩份）與按鈕不報讀 -->
                    <span class="sr-only">{{ current.text }}<template v-if="safeLink">，{{ current.buttonText }}</template><template v-if="external">（在新分頁開啟）</template></span>
                    <MarqueeText :text="current.text" @cycle="seconds => cycleSeconds = seconds" />
                    <span v-if="safeLink" aria-hidden="true"
                        class="inline-flex shrink-0 items-center gap-0.5 rounded-full px-3 py-1 text-xs shadow-md transition-transform group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-current group-focus-visible:ring-offset-1 motion-reduce:transition-none sm:text-sm"
                        :class="BUTTON_CLASSES[current.tone]">
                        {{ current.buttonText }}
                        <UIcon :name="external ? 'i-heroicons-arrow-top-right-on-square' : 'i-heroicons-arrow-right'" class="h-4 w-4" />
                    </span>
                </component>
            </div>
            <div class="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
                <!-- 兩則以上：手動換下一則（減少動態效果時不自動輪播，靠這個按鈕看下一則） -->
                <button v-if="multiple" type="button" :aria-label="`下一則公告（共 ${visibleItems.length} 則）`" :class="ICON_BUTTON_CLASS" @click="next">
                    <UIcon name="i-heroicons-chevron-right" class="h-5 w-5" aria-hidden="true" />
                </button>
                <button v-if="!preview" type="button" aria-label="關閉這則公告" :class="ICON_BUTTON_CLASS" @click="close">
                    <UIcon name="i-heroicons-x-mark" class="h-5 w-5" aria-hidden="true" />
                </button>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ANNOUNCEMENT_ROTATE_SECONDS, AnnouncementTone, isExternalLink, isSafeAnnouncementLink, type AnnouncementItem } from '~/utils/siteSetting'

// 全站公告列：固定在頁首最上方，輪播站長公告（後台「網站設定」）與全站回饋開啟時的回饋公告
// items 由呼叫端給：頁首傳 useAnnouncementDismissal 的 getShownItems（該顯示且訪客沒關過），後台預覽傳要預覽的那一則並加 preview（不能關閉）
// 一行顯示：放不下時改成跑馬燈，減少動態效果時改成截斷；兩則以上每 ANNOUNCEMENT_ROTATE_SECONDS 秒換下一則（長文字等跑馬燈跑完一輪），滑鼠移入、聚焦或減少動態效果時不自動換
const props = withDefaults(defineProps<{
    items: AnnouncementItem[]
    preview?: boolean
}>(), { preview: false })

const NuxtLink = resolveComponent('NuxtLink')
//白字在 acent-700 上、疊上流光（白 15%）最亮處仍有約 5:1；警示與回饋公告用深字在黃底上
const TONE_CLASSES: Record<AnnouncementTone, string> = {
    [AnnouncementTone.Info]: 'bg-gradient-to-r from-acent-800 via-acent-700 to-acent-800 text-acent-50',
    [AnnouncementTone.Warning]: 'bg-gradient-to-r from-ochre-300 via-ochre-200 to-ochre-300 text-ochre-950',
}
//按鈕跟底色反差：桃紅底配白按鈕、黃底配深色按鈕
const BUTTON_CLASSES: Record<AnnouncementTone, string> = {
    [AnnouncementTone.Info]: 'bg-acent-50 text-acent-800',
    [AnnouncementTone.Warning]: 'bg-ochre-950 text-ochre-50',
}
const TONE_ICONS: Record<AnnouncementTone, string> = {
    [AnnouncementTone.Info]: 'i-heroicons-megaphone',
    [AnnouncementTone.Warning]: 'i-heroicons-exclamation-triangle',
}
const ICON_BUTTON_CLASS = 'grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current motion-reduce:transition-none'

const { dismiss } = useAnnouncementDismissal()
const visibleItems = computed(() => props.items.filter(item => !!item.text))
const multiple = computed(() => visibleItems.value.length > 1)
const index = ref(0)
const current = computed(() => visibleItems.value.length ? visibleItems.value[index.value % visibleItems.value.length] : null)

// 連結再檢查一次（後台預覽的是還沒送出的表單內容）
const safeLink = computed(() => !!current.value?.link && isSafeAnnouncementLink(current.value.link))
const external = computed(() => isExternalLink(current.value?.link ?? ''))
const linkTag = computed(() => external.value ? 'a' : NuxtLink)
const linkAttrs = computed(() => external.value
    ? { href: current.value?.link, target: '_blank', rel: 'noopener noreferrer' }
    : { to: current.value?.link })

function next() {
    index.value = (index.value + 1) % Math.max(visibleItems.value.length, 1)
}
function close() {
    if (!current.value) return
    dismiss(current.value)
    //關掉的那則會從 items 移除，同一個位置換成下一則；關掉最後一則時回到第一則
    if (index.value >= visibleItems.value.length - 1) index.value = 0
}

// 自動輪播：只在瀏覽器端計時（SSR 固定顯示第一則）
const hovering = ref(false)
const focused = ref(false)
const cycleSeconds = ref(0)
// 聚焦狀態以「焦點是否還在公告列裡」為準：聚焦的元素被移除時有些瀏覽器（Firefox）不觸發 focusout，換一則後再確認一次，避免一直停在暫停
const root = ref<HTMLElement | null>(null)
function onFocusOut(event: FocusEvent) {
    focused.value = !!root.value?.contains(event.relatedTarget as Node | null)
}
watch(() => current.value && `${current.value.key}-${index.value}`, () => nextTick(() => {
    focused.value = !!root.value && root.value.contains(document.activeElement)
}))
const reducedMotion = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null
let motionQuery: MediaQueryList | null = null
const onMotionChange = (event: MediaQueryListEvent) => { reducedMotion.value = event.matches }
function schedule() {
    if (timer) clearTimeout(timer)
    timer = null
    if (!multiple.value || hovering.value || focused.value || reducedMotion.value) return
    timer = setTimeout(next, Math.max(ANNOUNCEMENT_ROTATE_SECONDS, cycleSeconds.value) * 1000)
}
onMounted(() => {
    motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.value = motionQuery.matches
    motionQuery.addEventListener('change', onMotionChange)
    watch([index, multiple, hovering, focused, cycleSeconds, reducedMotion], schedule, { immediate: true })
})
onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
    motionQuery?.removeEventListener('change', onMotionChange)
})
</script>

<style scoped>
/* 流光每 4 秒掃過一次 */
.announcement-shine {
    background: linear-gradient(100deg, transparent 0%, rgb(255 255 255 / 0.15) 50%, transparent 100%);
    animation: announcement-shine 4s ease-in-out infinite;
}
@keyframes announcement-shine {
    0% { transform: translateX(0); }
    45%, 100% { transform: translateX(400%); }
}

/* 圖示每 4 秒輕晃一下 */
.announcement-icon {
    animation: announcement-wiggle 4s ease-in-out infinite;
    transform-origin: 50% 50%;
}
@keyframes announcement-wiggle {
    0%, 80%, 100% { transform: rotate(0deg); }
    84% { transform: rotate(-14deg); }
    88% { transform: rotate(12deg); }
    92% { transform: rotate(-8deg); }
    96% { transform: rotate(4deg); }
}

@media (prefers-reduced-motion: reduce) {
    .announcement-shine { display: none; }
    .announcement-icon { animation: none; }
}
</style>
