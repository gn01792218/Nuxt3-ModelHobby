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
                    <MyHeaderMenuLink :item="link" :active="isActive(link.to)" :badge="linkBadge(link.to).count" :badge-label="linkBadge(link.to).label" :note="linkNote(link.to)" @click="close" />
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
import useMemberSummary from '~/composables/useMemberSummary'
import useCouponNotice from '~/composables/useCouponNotice'
import usePokeNotice from '~/composables/usePokeNotice'
import { POKE_PAGE_PATH } from '~/utils/pokeGame'

const { user } = useUser()
const { logout } = useAuth()
const { memberLinks, festivalLinks, isActive, isMemberActive } = useSiteNav()

const { displayName, resetIfUserChanged } = useMyProfile()
const { unopened } = useGiftNotice()
const { usableCoupons, storeCredit } = useCouponNotice()
const { pokeChances, pokePendingPrizes } = usePokeNotice()
const { unclaimedFestivalGifts } = useFestivalGiftNotice()
const { loadMemberSummary, refreshMemberSummary } = useMemberSummary()
const hasNotice = computed(() => unopened.value > 0 || unclaimedFestivalGifts.value.length > 0)
//換頁時隔一段時間重讀會員摘要：在別的分頁或裝置領完節慶禮、收到禮物、活動結束或送完後，提示會跟著更新
const route = useRoute()
watch(() => route.path, () => {
    if (import.meta.client) void refreshMemberSummary()
})
//選單項目旁的數量：未拆封禮物、可用優惠券、洞洞樂剩幾次（可用優惠券與洞洞樂次數常態存在，不算進頭像紅點）
const GIFTS_PATH = '/User/Gifts'
const COUPONS_PATH = '/User/Coupons'
function linkBadge(to: string): { count: number, label: string } {
    if (to === GIFTS_PATH) return { count: unopened.value, label: '份未拆封' }
    if (to === COUPONS_PATH) return { count: usableCoupons.value, label: '張可以使用' }
    if (to === POKE_PAGE_PATH) return { count: Math.max(0, pokeChances.value ?? 0), label: '次可以戳' }
    return { count: 0, label: '' }
}
//「我的禮物」下方提醒洞洞樂實體獎品等著跟下一筆訂單一起寄，促進下一次購買；「優惠券與購物金」下方顯示購物金餘額（有才顯示）
function linkNote(to: string): string {
    if (to === COUPONS_PATH) return storeCredit.value > 0 ? `購物金 NT$ ${storeCredit.value.toLocaleString('en-US')}` : ''
    const count = pokePendingPrizes.value?.count ?? 0
    return to === GIFTS_PATH && count > 0 ? `${count} 個洞洞樂獎品待寄` : ''
}
//名稱優先顯示會員自己設定的暱稱；暱稱、未拆禮物數、可用優惠券張數、節慶禮提示一次背景讀取，失敗就顯示登入帳號的名稱
watch(() => user.value?.id, () => {
    resetIfUserChanged()
    if (import.meta.client) void loadMemberSummary()
}, { immediate: true })
const initial = computed(() => Array.from(displayName.value.trim())[0]?.toUpperCase() || '會')
</script>
