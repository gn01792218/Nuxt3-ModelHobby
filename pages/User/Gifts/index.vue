<template>
    <main class="mx-auto max-w-3xl">
        <SectionTitle title="我的禮物" icon="i-heroicons-gift" />
        <p class="mb-4 text-sm text-steel-300">你收到或購買的數位組裝模型：從板件剪下零件、組裝、上色、貼水貼，進度會自動儲存，換裝置也能接著做。</p>
        <div v-if="gifts === null" class="py-16 text-center text-steel-300" role="status">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</div>
        <div v-else-if="!gifts.length" class="py-16 text-center text-steel-300">
            <UIcon name="i-heroicons-gift" class="mx-auto mb-3 h-10 w-10 text-steel-400" aria-hidden="true" />
            <p>目前還沒有禮物，收到時會寄信通知你。</p>
            <UButton v-if="kitsOnSale" class="mt-4" :to="{ path: '/shop', query: { tab: 'digital' } }" color="primary" icon="i-heroicons-shopping-bag" label="到商店看數位套件" />
        </div>
        <ul v-else class="space-y-5">
            <!-- 同一盒有好幾份時放在同一組，標出共幾盒 -->
            <li v-for="group in groups" :key="group.slug">
                <section :class="group.gifts.length > 1 ? 'rounded-3xl bg-white/5 p-2 ring-1 ring-white/10 sm:p-3' : ''">
                    <h2 v-if="group.gifts.length > 1" class="mb-2 flex items-center gap-2 px-1 text-sm font-bold text-steel-100">
                        <UIcon name="i-heroicons-square-3-stack-3d" class="h-5 w-5 text-ochre-300" aria-hidden="true" />
                        <TruncateText :text="group.gifts[0]!.kit.title" />
                        <span class="shrink-0 rounded bg-main-700 px-2 py-0.5 text-xs text-white">共 {{ group.gifts.length }} 盒</span>
                    </h2>
                    <ul class="space-y-3">
                        <li v-for="gift in group.gifts" :key="gift.id">
                            <component :is="gift.openedAt ? 'div' : GlowBorder" v-bind="gift.openedAt ? {} : { tone: 'gold' }" class="rounded-[19px]">
                                <NuxtLink
                                    :to="`/User/Gifts/${gift.id}`"
                                    class="flex items-center gap-4 rounded-2xl bg-olive-900 p-4 ring-1 ring-white/10 transition hover:bg-olive-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                                >
                                    <span class="relative w-24 shrink-0 sm:w-32">
                                        <DigitalKitBoxArt :slug="gift.kit.slug" :title="gift.kit.title" decorative class="w-full rounded-lg" />
                                        <span class="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full ring-2 ring-olive-900" :class="gift.openedAt ? 'bg-olive-700' : 'bg-acent-600'" aria-hidden="true">
                                            <UIcon :name="gift.completedAt ? 'i-heroicons-trophy' : gift.openedAt ? 'i-heroicons-wrench-screwdriver' : 'i-heroicons-gift'" class="h-4 w-4 text-ochre-300" />
                                        </span>
                                    </span>
                                    <span class="min-w-0 flex-1">
                                        <span class="flex flex-wrap items-center gap-2">
                                            <TruncateText :text="gift.kit.title" class="font-bold text-steel-50" />
                                            <span v-if="getKitGiftCopyLabel(gift)" class="rounded bg-main-700 px-2 py-0.5 text-xs font-bold text-white">{{ getKitGiftCopyLabel(gift) }}</span>
                                            <DigitalKitGiftStatusBadge :gift="gift" />
                                        </span>
                                        <DigitalKitDifficulty :value="gift.kit.difficulty" class="mt-1" />
                                        <span v-if="gift.campaignTitle" class="mt-1 block text-xs font-bold text-ochre-300">參加「{{ gift.campaignTitle }}」活動獲得</span>
                                        <span class="mt-1 block text-sm text-steel-300">{{ gift.message || gift.kit.summary }}</span>
                                        <span class="mt-1 block text-xs text-steel-300">收到時間：{{ formatMemberDate(gift.createdAt) }}・{{ gift.kit.partCount }} 個零件</span>
                                    </span>
                                    <UIcon name="i-heroicons-chevron-right" class="h-5 w-5 shrink-0 text-steel-300" aria-hidden="true" />
                                </NuxtLink>
                            </component>
                        </li>
                    </ul>
                </section>
            </li>
        </ul>
        <!-- 商店有販售數位套件時，提供再買一盒的入口 -->
        <NuxtLink v-if="gifts?.length && kitsOnSale" :to="{ path: '/shop', query: { tab: 'digital' } }" class="mt-6 flex items-center justify-center gap-1 text-sm text-main-300 underline hover:text-main-200">
            <UIcon name="i-heroicons-shopping-bag" aria-hidden="true" />想再組一盒？到商店看數位套件
        </NuxtLink>
    </main>
</template>

<script setup lang="ts">
import useKitShopAPI from "~/composables/api/useKitShopAPI"
import { GlowBorder } from '#components'
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { MyKitGift } from '~/types/digitalKit'
import { formatMemberDate } from '~/utils/member'
import { getKitGiftCopyLabel, groupKitGifts } from '~/utils/digitalKit'

// 我的禮物（限登入）：站長送的數位組裝模型，未拆封的用發光外框標示；同一盒有好幾份時放在同一組並標出作品名稱或第幾盒
const { getMyGifts } = useDigitalKitAPI()
const { setGiftNotice } = useGiftNotice()
const gifts = ref<MyKitGift[] | null>(null)
const loadFailed = ref(false)
const groups = computed(() => groupKitGifts(gifts.value ?? []))
onMounted(async () => {
    const result = await getMyGifts()
    loadFailed.value = !result
    gifts.value = result
    if (result) setGiftNotice(result.filter(gift => !gift.openedAt).length)
})


usePageSeo(() => ({ title: '我的禮物' }))
//商店有上架的數位套件才顯示購買入口（不 await，不擋頁面）
const { data: shopKits } = useKitShopAPI().useShopKits()
const kitsOnSale = computed(() => !!shopKits.value?.length)
</script>
