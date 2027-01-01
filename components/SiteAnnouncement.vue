<template>
    <div v-if="visible" role="region" aria-label="網站公告" class="relative h-9 overflow-hidden sm:h-10" :class="TONE_CLASSES[announcement.announcementTone]">
        <!-- 流光：斜向亮帶定時掃過（裝飾）；減少動態效果時不顯示 -->
        <span class="announcement-shine pointer-events-none absolute inset-y-0 -left-1/3 w-1/3" aria-hidden="true" />
        <!-- 固定一行：圖示、文字、按鈕排成一組置中；文字放不下時文字區撐到最寬並改成跑馬燈（滑鼠移入或鍵盤聚焦時暫停）；右側留出關閉按鈕的位置 -->
        <div class="relative flex h-full items-center justify-center gap-2 pl-4 pr-12 text-sm font-bold sm:px-14 sm:text-base">
            <UIcon :name="TONE_ICONS[announcement.announcementTone]" class="announcement-icon h-5 w-5 shrink-0 sm:h-6 sm:w-6" aria-hidden="true" />
            <!-- 有連結時文字與右側按鈕是同一個連結（鍵盤只停一次），按鈕固定不跟著跑馬燈移動 -->
            <component :is="safeLink ? linkTag : 'div'" v-bind="safeLink ? linkAttrs : {}"
                class="announcement-hover group flex min-w-0 items-center gap-2 focus-visible:outline-none">
                <!-- 報讀只讀一次全文與按鈕文字；畫面上的文字（跑馬燈會有兩份）與按鈕不報讀 -->
                <span class="sr-only">{{ announcement.announcementText }}<template v-if="safeLink">，{{ buttonText }}</template><template v-if="external">（在新分頁開啟）</template></span>
                <span ref="viewportRef" class="relative block min-w-0 overflow-hidden whitespace-nowrap" aria-hidden="true">
                    <!-- 量文字寬度用，不顯示 -->
                    <span ref="measureRef" class="invisible absolute left-0 top-0">{{ announcement.announcementText }}</span>
                    <span v-if="scrolling" class="announcement-track inline-flex" :style="{ animationDuration: `${duration}s` }">
                        <span class="pr-16">{{ announcement.announcementText }}</span>
                        <span class="pr-16">{{ announcement.announcementText }}</span>
                    </span>
                    <TruncateText v-else :text="announcement.announcementText" tag="span" :touch-lines="1" class="block" />
                </span>
                <span v-if="safeLink" aria-hidden="true"
                    class="inline-flex shrink-0 items-center gap-0.5 rounded-full px-3 py-1 text-xs shadow-md transition-transform group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-current group-focus-visible:ring-offset-1 motion-reduce:transition-none sm:text-sm"
                    :class="BUTTON_CLASSES[announcement.announcementTone]">
                    {{ buttonText }}
                    <UIcon :name="external ? 'i-heroicons-arrow-top-right-on-square' : 'i-heroicons-arrow-right'" class="h-4 w-4" />
                </span>
            </component>
            <button v-if="dismissible" type="button" aria-label="關閉公告"
                class="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full transition-colors hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current motion-reduce:transition-none"
                @click="dismiss(announcement)">
                <UIcon name="i-heroicons-x-mark" class="h-5 w-5" aria-hidden="true" />
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
import { AnnouncementTone, getAnnouncementButtonText, isExternalLink, isSafeAnnouncementLink, type SiteSettings } from '~/utils/siteSetting'

// 全站公告列（後台「網站設定」）：固定在頁首最上方，在顯示期間內才出現；訪客關閉後不再顯示，文字或連結改了會重新顯示（useAnnouncementDismissal）
// 一行顯示：放不下時改成跑馬燈，減少動態效果時改成截斷；preview：後台預覽用，不看開關與期間、不能關閉
const props = withDefaults(defineProps<{
    announcement: Pick<SiteSettings, 'announcementEnabled' | 'announcementText' | 'announcementLink' | 'announcementButtonText' | 'announcementTone' | 'announcementStartsAt' | 'announcementEndsAt'>
    preview?: boolean
}>(), { preview: false })

const NuxtLink = resolveComponent('NuxtLink')
//白字在 acent-700 上、疊上流光（白 15%）最亮處仍有約 5:1；警示用深字在黃底上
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
const MARQUEE_PX_PER_SECOND = 60
const MARQUEE_GAP_PX = 64 // 對應 pr-16，兩份文字之間的間距

const { isShown, dismiss } = useAnnouncementDismissal()
const dismissible = computed(() => !props.preview)
const visible = computed(() => props.preview ? !!props.announcement.announcementText : isShown(props.announcement))

// 連結再檢查一次（後台預覽的是還沒送出的表單內容）
const safeLink = computed(() => !!props.announcement.announcementLink && isSafeAnnouncementLink(props.announcement.announcementLink))
const external = computed(() => isExternalLink(props.announcement.announcementLink))
const buttonText = computed(() => getAnnouncementButtonText(props.announcement))
const linkTag = computed(() => external.value ? 'a' : NuxtLink)
const linkAttrs = computed(() => external.value
    ? { href: props.announcement.announcementLink, target: '_blank', rel: 'noopener noreferrer' }
    : { to: props.announcement.announcementLink })

// 文字比可用寬度長才跑馬燈；SSR 與量測前先顯示截斷的一行（高度相同，不會跳動）
const viewportRef = ref<HTMLElement | null>(null)
const measureRef = ref<HTMLElement | null>(null)
const scrolling = ref(false)
const duration = ref(0)
let resizeObserver: ResizeObserver | null = null
let reducedMotion: MediaQueryList | null = null

function updateScrolling() {
    const viewport = viewportRef.value
    const measure = measureRef.value
    if (!viewport || !measure) return
    const textWidth = measure.offsetWidth
    scrolling.value = !reducedMotion?.matches && textWidth > viewport.clientWidth
    duration.value = (textWidth + MARQUEE_GAP_PX) / MARQUEE_PX_PER_SECOND
}

onMounted(() => {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.addEventListener('change', updateScrolling)
    resizeObserver = new ResizeObserver(updateScrolling)
    watch([visible, () => props.announcement.announcementText], async () => {
        await nextTick()
        resizeObserver?.disconnect()
        if (viewportRef.value) resizeObserver?.observe(viewportRef.value)
        updateScrolling()
    }, { immediate: true })
})
onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    reducedMotion?.removeEventListener('change', updateScrolling)
})
</script>

<style scoped>
/* 跑馬燈：兩份相同文字接在一起，移動一份的寬度剛好無縫循環；滑鼠移入、鍵盤聚焦時暫停 */
.announcement-track {
    animation: announcement-marquee linear infinite;
}
.announcement-hover:hover .announcement-track,
.announcement-hover:focus-visible .announcement-track {
    animation-play-state: paused;
}
@keyframes announcement-marquee {
    from { transform: translateX(0); }
    to { transform: translateX(-50%); }
}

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
    .announcement-icon, .announcement-track { animation: none; }
}
</style>
