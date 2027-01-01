<template>
    <!-- 節慶禮橫幅（首頁、商店）：進行中的活動，點了進領取頁；沒有活動或載入失敗就不顯示 -->
    <section v-if="banners?.length" aria-label="節慶禮" class="space-y-3">
        <GlowBorder v-for="banner in banners" :key="banner.slug" tone="gold" class="rounded-[19px]">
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
    </section>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { FestivalGiftBanner } from '~/types/festivalGift'
import { formatAddOnEndDate } from '~/utils/addOn'
import { describeFestivalGiftEndingSoon } from '~/utils/festivalGift'

const { useFestivalGiftBanners } = useFestivalGiftAPI()
const { data: banners } = useFestivalGiftBanners()

function describeOptions(banner: FestivalGiftBanner) {
    const parts = [banner.kitSlugs.length ? `數位組裝模型 ${banner.kitSlugs.length} 款` : '', banner.couponCount ? `優惠券 ${banner.couponCount} 張` : ''].filter(Boolean)
    return parts.join('、')
}
</script>
