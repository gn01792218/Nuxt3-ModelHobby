<template>
    <main class="mx-auto max-w-3xl">
        <SectionTitle title="我的禮物" icon="i-heroicons-gift" />
        <p class="mb-4 text-sm text-steel-300">站長送你的數位組裝模型：從板件剪下零件、組裝、上色、貼水貼，進度會自動儲存，換裝置也能接著做。</p>
        <div v-if="gifts === null" class="py-16 text-center text-steel-300" role="status">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</div>
        <div v-else-if="!gifts.length" class="py-16 text-center text-steel-300">
            <UIcon name="i-heroicons-gift" class="mx-auto mb-3 h-10 w-10 text-steel-400" aria-hidden="true" />
            <p>目前還沒有禮物，收到時會寄信通知你。</p>
        </div>
        <ul v-else class="space-y-3">
            <li v-for="gift in gifts" :key="gift.id">
                <component :is="gift.openedAt ? 'div' : GlowBorder" v-bind="gift.openedAt ? {} : { tone: 'gold' }" class="rounded-[19px]">
                    <NuxtLink
                        :to="`/User/Gifts/${gift.id}`"
                        class="flex items-center gap-4 rounded-2xl bg-olive-900 p-4 ring-1 ring-white/10 transition hover:bg-olive-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                    >
                        <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl" :class="gift.openedAt ? 'bg-white/10' : 'bg-acent-600'" aria-hidden="true">
                            <UIcon :name="gift.completedAt ? 'i-heroicons-trophy' : gift.openedAt ? 'i-heroicons-wrench-screwdriver' : 'i-heroicons-gift'" class="h-7 w-7 text-ochre-300" />
                        </span>
                        <span class="min-w-0 flex-1">
                            <span class="flex flex-wrap items-center gap-2">
                                <TruncateText :text="gift.kit.title" class="font-bold text-steel-50" />
                                <DigitalKitGiftStatusBadge :gift="gift" />
                            </span>
                            <span v-if="gift.campaignTitle" class="mt-1 block text-xs font-bold text-ochre-300">參加「{{ gift.campaignTitle }}」活動獲得</span>
                            <span class="mt-1 block text-sm text-steel-300">{{ gift.message || gift.kit.summary }}</span>
                            <span class="mt-1 block text-xs text-steel-300">收到時間：{{ formatMemberDate(gift.createdAt) }}・{{ gift.kit.partCount }} 個零件</span>
                        </span>
                        <UIcon name="i-heroicons-chevron-right" class="h-5 w-5 shrink-0 text-steel-300" aria-hidden="true" />
                    </NuxtLink>
                </component>
            </li>
        </ul>
    </main>
</template>

<script setup lang="ts">
import { GlowBorder } from '#components'
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { MyKitGift } from '~/types/digitalKit'
import { formatMemberDate } from '~/utils/member'

// 我的禮物（限登入）：站長送的數位組裝模型，未拆封的用發光外框標示
const { getMyGifts } = useDigitalKitAPI()
const { setGiftNotice } = useGiftNotice()
const gifts = ref<MyKitGift[] | null>(null)
const loadFailed = ref(false)
onMounted(async () => {
    const result = await getMyGifts()
    loadFailed.value = !result
    gifts.value = result
    if (result) setGiftNotice(result.filter(gift => !gift.openedAt).length)
})


usePageSeo(() => ({ title: '我的禮物' }))
</script>
