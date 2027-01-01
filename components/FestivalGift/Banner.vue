<template>
    <!-- 節慶禮橫幅（首頁、商店）：進行中的活動，點了進領取頁；沒有活動或載入失敗就不顯示 -->
    <!-- 登入者已經領過的活動縮成一行，直接帶去領到的那盒套件繼續拼裝（getClaimedFestivalGiftLink）；登入者要等讀到自己的領取狀況才顯示，不會先出現大橫幅再縮小 -->
    <section v-if="ready && (openBanners.length || claimedBanners.length)" aria-label="節慶禮" class="space-y-3">
        <GlowBorder v-for="banner in openBanners" :key="banner.slug" tone="gold" class="rounded-[19px]">
            <NuxtLink
                :to="`/gift/${banner.slug}`"
                class="flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-earth-800 via-earth-900 to-earth-950 p-4 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre-300 motion-reduce:transition-none sm:flex-row sm:items-center"
            >
                <span v-if="banner.kitSlugs.length" class="flex shrink-0 -space-x-6" aria-hidden="true">
                    <DigitalKitBoxArt v-for="slug in banner.kitSlugs.slice(0, 2)" :key="slug" :slug="slug" title="" decorative class="w-32 rounded-lg shadow-lg ring-2 ring-earth-950 sm:w-36" />
                </span>
                <span class="min-w-0 flex-1 space-y-1">
                    <span class="inline-flex items-center gap-1 rounded bg-ochre-400 px-2 py-0.5 text-xs font-black text-earth-950">
                        <UIcon :name="describeFestivalGiftEndingSoon(banner.endsAt) ? 'i-heroicons-clock-solid' : 'i-heroicons-sparkles-solid'" class="h-4 w-4" />{{ describeFestivalGiftEndingSoon(banner.endsAt) ?? '限時領取' }}
                    </span>
                    <span class="block text-xl font-black text-ochre-100">{{ banner.title }}</span>
                    <span v-if="banner.description" class="block text-sm text-earth-100">{{ banner.description }}</span>
                    <span class="block text-xs text-earth-200">{{ describeOptions(banner) }}・領取期限到 {{ formatAddOnEndDate(banner.endsAt) }}</span>
                </span>
                <span class="inline-flex shrink-0 items-center justify-center gap-1 rounded-full bg-ochre-400 px-5 py-2.5 font-bold text-earth-950">
                    立即領取<UIcon name="i-heroicons-chevron-right-20-solid" class="h-5 w-5" aria-hidden="true" />
                </span>
            </NuxtLink>
        </GlowBorder>

        <NuxtLink
            v-for="{ banner, link, hasKit } in claimedBanners"
            :key="banner.slug"
            :to="link.to"
            class="flex items-center gap-3 rounded-xl bg-earth-900/90 px-3 py-2 ring-1 ring-ochre-300/30 transition hover:bg-earth-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre-300 motion-reduce:transition-none"
        >
            <DigitalKitBoxArt v-if="hasKit && banner.kitSlugs[0]" :slug="banner.kitSlugs[0]" title="" decorative class="w-14 shrink-0 rounded" />
            <UIcon v-else name="i-heroicons-gift-solid" class="h-6 w-6 shrink-0 text-ochre-300" aria-hidden="true" />
            <span class="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-earth-100">
                <UIcon name="i-heroicons-check-circle-solid" class="h-4 w-4 shrink-0 text-olive-300" aria-hidden="true" />
                <span class="shrink-0">已領取</span>
                <TruncateText :text="banner.title" tag="span" class="min-w-0 font-bold text-ochre-100" :touch-lines="1" />
            </span>
            <span class="inline-flex shrink-0 items-center gap-0.5 text-sm font-bold text-ochre-200">
                {{ link.label }}<UIcon name="i-heroicons-chevron-right-20-solid" class="h-5 w-5" aria-hidden="true" />
            </span>
        </NuxtLink>
        <!-- 領過的人：引導去商店看其他數位套件（沒有上架中的套件就不顯示） -->
        <div v-if="claimedBanners.length" class="text-right">
            <DigitalKitShopSuggest variant="link" title="喜歡嗎？商店還有更多數位套件" />
        </div>
    </section>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { FestivalGiftBanner } from '~/types/festivalGift'
import { formatAddOnEndDate } from '~/utils/addOn'
import { describeFestivalGiftEndingSoon, getClaimedFestivalGiftLink } from '~/utils/festivalGift'

const { useFestivalGiftBanners } = useFestivalGiftAPI()
const { data: banners } = useFestivalGiftBanners()
const { user } = useUser()
const { claimedFestivalGifts, festivalGiftNoticeReady: ready } = useFestivalGiftNotice()

const findClaim = (banner: FestivalGiftBanner) => user.value ? claimedFestivalGifts.value.find(item => item.slug === banner.slug) : undefined
const openBanners = computed(() => (banners.value ?? []).filter(banner => !findClaim(banner)))
const claimedBanners = computed(() => (banners.value ?? []).flatMap((banner) => {
    const claim = findClaim(banner)
    //只領到券的不顯示套件封繪
    return claim ? [{ banner, link: getClaimedFestivalGiftLink(claim.kitGiftIds), hasKit: claim.kitGiftIds.length > 0 }] : []
}))

function describeOptions(banner: FestivalGiftBanner) {
    const parts = [banner.kitSlugs.length ? `數位組裝模型 ${banner.kitSlugs.length} 款` : '', banner.couponCount ? `優惠券 ${banner.couponCount} 張` : ''].filter(Boolean)
    return parts.join('、')
}
</script>
