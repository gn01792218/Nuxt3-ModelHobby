<template>
    <div v-if="visible" role="region" aria-label="網站公告" :class="TONE_CLASSES[announcement.announcementTone]">
        <div class="flex items-center gap-2 px-4 py-2 text-sm sm:px-10">
            <UIcon :name="TONE_ICONS[announcement.announcementTone]" class="h-5 w-5 shrink-0" aria-hidden="true" />
            <component :is="linkTag" v-if="safeLink" v-bind="linkAttrs"
                class="min-w-0 flex-1 font-medium underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none">
                {{ announcement.announcementText }}
                <UIcon :name="external ? 'i-heroicons-arrow-top-right-on-square' : 'i-heroicons-chevron-right'" class="ml-0.5 inline h-4 w-4 align-[-3px]" aria-hidden="true" />
                <span v-if="external" class="sr-only">（在新分頁開啟）</span>
            </component>
            <p v-else class="min-w-0 flex-1 font-medium">{{ announcement.announcementText }}</p>
            <button v-if="dismissible" type="button" aria-label="關閉公告"
                class="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current motion-reduce:transition-none"
                @click="dismiss">
                <UIcon name="i-heroicons-x-mark" class="h-5 w-5" aria-hidden="true" />
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
import { AnnouncementTone, getAnnouncementSignature, isAnnouncementVisible, isExternalLink, isSafeAnnouncementLink, type SiteSettings } from '~/utils/siteSetting'

// 全站公告列（後台「網站設定」）：在顯示期間內才出現；訪客關閉後記在 cookie（SSR 也讀得到，不會先閃一下），文字或連結改了會重新顯示
// preview：後台預覽用，不看開關與期間、不能關閉
const props = withDefaults(defineProps<{
    announcement: Pick<SiteSettings, 'announcementEnabled' | 'announcementText' | 'announcementLink' | 'announcementTone' | 'announcementStartsAt' | 'announcementEndsAt'>
    preview?: boolean
}>(), { preview: false })

const NuxtLink = resolveComponent('NuxtLink')
const TONE_CLASSES: Record<AnnouncementTone, string> = {
    [AnnouncementTone.Info]: 'bg-main-800 text-main-50',
    [AnnouncementTone.Warning]: 'bg-ochre-200 text-ochre-950',
}
const TONE_ICONS: Record<AnnouncementTone, string> = {
    [AnnouncementTone.Info]: 'i-heroicons-megaphone',
    [AnnouncementTone.Warning]: 'i-heroicons-exclamation-triangle',
}

const dismissed = useCookie<string | null>('site-announcement-dismissed', { maxAge: 60 * 60 * 24 * 90, sameSite: 'lax', default: () => null })
const signature = computed(() => getAnnouncementSignature(props.announcement))
const dismissible = computed(() => !props.preview)
const visible = computed(() => props.preview
    ? !!props.announcement.announcementText
    : isAnnouncementVisible(props.announcement) && dismissed.value !== signature.value)

// 連結再檢查一次（後台預覽的是還沒送出的表單內容）
const safeLink = computed(() => !!props.announcement.announcementLink && isSafeAnnouncementLink(props.announcement.announcementLink))
const external = computed(() => isExternalLink(props.announcement.announcementLink))
const linkTag = computed(() => external.value ? 'a' : NuxtLink)
const linkAttrs = computed(() => external.value
    ? { href: props.announcement.announcementLink, target: '_blank', rel: 'noopener noreferrer' }
    : { to: props.announcement.announcementLink })

function dismiss() {
    dismissed.value = signature.value
}
</script>
