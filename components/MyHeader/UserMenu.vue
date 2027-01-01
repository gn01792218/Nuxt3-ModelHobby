<template>
    <!-- 頭像選單：會員頁面＋登出；站長功能在旁邊的後台選單（AdminMenu.vue） -->
    <MyHeaderDropdownMenu label="會員選單" panel-id="user-menu-panel" :active="isMemberActive" button-class="p-1 sm:pr-2.5">
        <template #button>
            <span class="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-acent-600 to-acent-800 text-sm font-bold text-main-50"
                aria-hidden="true">{{ initial }}<span v-if="hasNotice" class="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-acent-400 ring-2 ring-main-950" /></span>
            <span v-if="unopened" class="sr-only">，有 {{ unopened }} 份未拆封的禮物</span>
            <span v-if="unclaimedFestivalGifts.length" class="sr-only">，有 {{ unclaimedFestivalGifts.length }} 份節慶禮可以領</span>
            <TruncateText :text="displayName" :touch-lines="1" class="hidden max-w-[8rem] font-medium sm:block" />
        </template>
        <template #default="{ close }">
            <div class="px-3 pb-2 pt-1.5">
                <p class="text-xs text-main-200">歡迎回來</p>
                <TruncateText :text="displayName" :touch-lines="1" class="font-medium" />
            </div>
            <div class="my-1 h-px bg-main-50/10" />
            <!-- 進行中、還沒領的節慶禮：放最上面，領完就消失 -->
            <ul v-if="festivalLinks.length" class="mb-1">
                <li v-for="link in festivalLinks" :key="link.to">
                    <MyHeaderMenuLink :item="link" :active="false" :badge="1" badge-label="份禮物可以領" class="font-bold text-ochre-200" @click="close" />
                </li>
            </ul>
            <ul>
                <li v-for="link in memberLinks" :key="link.to">
                    <MyHeaderMenuLink :item="link" :active="isActive(link.to)" :badge="link.to === GIFTS_PATH ? unopened : 0" badge-label="份未拆封" @click="close" />
                </li>
            </ul>
            <div class="my-1 h-px bg-main-50/10" />
            <button type="button"
                class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 hover:bg-main-50/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                @click="close(); logout()">
                <UIcon name="i-heroicons-arrow-right-on-rectangle" class="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>登出</span>
            </button>
        </template>
    </MyHeaderDropdownMenu>
</template>

<script setup lang="ts">
import type { SiteNavItem } from '~/composables/useSiteNav'
import { Authority } from '~/types/Auth'
import { describeFestivalGiftEndingSoon } from '~/utils/festivalGift'
const { user } = useUser()
const { logout } = useAuth()
const { memberLinks, isActive, isMemberActive } = useSiteNav()

const { displayName, loadProfile, resetIfUserChanged } = useMyProfile()
const { unopened, loadGiftNotice } = useGiftNotice()
const { unclaimedFestivalGifts, loadFestivalGiftNotice } = useFestivalGiftNotice()
// 快結束時在選單項目後面加上剩幾天，提醒趕快領
function endingSoonSuffix(endsAt: string) {
    const text = describeFestivalGiftEndingSoon(endsAt)
    return text ? `（${text}）` : ''
}
const hasNotice = computed(() => unopened.value > 0 || unclaimedFestivalGifts.value.length > 0)
const festivalLinks = computed<SiteNavItem[]>(() => unclaimedFestivalGifts.value.map(gift => ({ label: `領取${gift.title}${endingSoonSuffix(gift.endsAt)}`, to: `/gift/${gift.slug}`, icon: 'i-heroicons-sparkles-solid', authority: Authority.MEMBER })))
const GIFTS_PATH = '/User/Gifts'
//名稱優先顯示會員自己設定的暱稱，背景讀取，失敗就顯示登入帳號的名稱
watch(() => user.value?.id, () => {
    resetIfUserChanged()
    if (import.meta.client) {
        loadProfile({ silent: true })
        loadGiftNotice()
        loadFestivalGiftNotice()
    }
}, { immediate: true })
const initial = computed(() => Array.from(displayName.value.trim())[0]?.toUpperCase() || '會')
</script>
