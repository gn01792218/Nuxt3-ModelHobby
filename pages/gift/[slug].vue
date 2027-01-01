<template>
    <main v-if="detail" class="mx-auto max-w-4xl space-y-6">
        <!-- 活動標題與規則 -->
        <header class="space-y-2 rounded-3xl bg-gradient-to-br from-earth-800 via-earth-900 to-earth-950 p-5 ring-1 ring-ochre-700/50 sm:p-7">
            <p class="inline-flex items-center gap-1 rounded bg-ochre-400 px-2 py-0.5 text-xs font-black text-earth-950">
                <UIcon name="i-heroicons-sparkles-solid" class="h-4 w-4" aria-hidden="true" />節慶禮
            </p>
            <div class="flex items-start gap-3">
                <h1 class="flex-1 text-2xl font-black text-ochre-100 sm:text-3xl">{{ detail.title }}</h1>
                <ShareButton class="shrink-0" :name="detail.title" />
            </div>
            <p v-if="endingSoon" class="inline-flex items-center gap-1 rounded bg-acent-700 px-2 py-0.5 text-sm font-bold text-white">
                <UIcon name="i-heroicons-clock-solid" class="h-4 w-4" aria-hidden="true" />{{ endingSoon }}，記得領取
            </p>
            <p v-if="detail.description" class="whitespace-pre-line text-earth-100">{{ detail.description }}</p>
            <p class="text-sm text-earth-200">
                領取期間：{{ formatPeriodText(detail.startsAt, detail.endsAt, formatDateYYYYMMDD) }}・{{ detail.mode === 'one' ? '以下禮物任選一個，選了就不能更換' : '以下禮物一次全部送你' }}・每人限領一次
            </p>
        </header>

        <!-- 選項：只能選一個時是單選卡片 -->
        <section aria-labelledby="gift-options-title" class="space-y-3">
            <h2 id="gift-options-title" class="text-lg font-bold text-steel-50">{{ detail.mode === 'one' ? '選一份禮物' : '你會拿到' }}</h2>
            <FestivalGiftOptionList v-model:selected="selected" :options="detail.options" :selectable="selectable" :owned-coupon-ids="status?.ownedCouponIds ?? []" :kit-links="claimedKitLinks" />
        </section>

        <!-- 領取區：依登入、驗證、是否領過顯示不同內容 -->
        <section aria-live="polite" class="rounded-2xl bg-earth-950 p-4 ring-1 ring-ochre-700/50 sm:p-5">
            <div v-if="claimed" class="space-y-3">
                <p class="flex items-center gap-2 text-lg font-bold text-ochre-100">
                    <UIcon name="i-heroicons-check-badge-solid" class="h-7 w-7 text-ochre-300" aria-hidden="true" />{{ justClaimed ? '領取成功！' : '你已經領過這個活動的禮物' }}
                </p>
                <ul v-if="claimed.items.length" class="list-disc pl-6 text-earth-100">
                    <li v-for="item in claimed.items" :key="item">{{ item }}</li>
                </ul>
                <div class="flex flex-wrap gap-2">
                    <!-- 剛領到是「拆開禮物」，回來的人是「去拼裝」 -->
                    <UButton
                        v-for="(id, index) in claimed.kitGiftIds"
                        :key="id"
                        :to="`/User/Gifts/${id}`"
                        color="primary"
                        size="lg"
                        :icon="justClaimed ? 'i-heroicons-gift' : 'i-heroicons-wrench-screwdriver'"
                        :label="kitButtonLabel(index, claimed.kitGiftIds.length)"
                    />
                    <UButton v-if="claimed.couponIds.length" to="/User/Coupons" color="gray" size="lg" icon="i-heroicons-ticket" label="查看我的優惠券" />
                </div>
                <div v-if="detail.status === 'active'" class="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
                    <p class="flex-1 text-sm text-earth-100">好東西要分享：朋友登入會員也能領一份（送完為止）。</p>
                    <ShareButton :name="detail.title" label="分享給朋友一起領" />
                </div>
            </div>
            <p v-else-if="detail.status === 'upcoming'" class="text-earth-100">活動 {{ formatDateYYYYMMDD(new Date(detail.startsAt)) }} 開始，到時候再來領取喔！</p>
            <p v-else-if="detail.status === 'ended'" class="text-earth-100">活動已經結束了，謝謝你的支持。</p>
            <div v-else-if="!user" class="flex flex-wrap items-center gap-3">
                <p class="flex-1 text-earth-100">登入會員就能領取（需要完成 Email 驗證）。</p>
                <UButton :to="getLoginRoute(route.fullPath)" color="primary" size="lg" label="登入後領取" />
            </div>
            <p v-else-if="!status" class="text-earth-200" role="status">{{ statusFailed ? '讀取領取狀態失敗，請重新整理頁面' : '讀取中…' }}</p>
            <p v-else-if="!status.emailVerified" class="text-earth-100">請先到信箱完成 Email 驗證，驗證後重新整理這一頁就能領取。</p>
            <div v-else class="flex flex-wrap items-center gap-3">
                <p class="flex-1 text-sm text-earth-100">
                    <template v-if="detail.mode === 'one'">{{ selectedOption ? `已選擇：${optionLabel(selectedOption)}` : '請先在上方選一份禮物。' }}</template>
                    <template v-else>{{ claimableCount ? `按下領取，${claimableCount} 份禮物一次放進你的帳號。` : '禮物都被領完了，下次請早。' }}</template>
                </p>
                <UButton
                    color="primary"
                    size="lg"
                    icon="i-heroicons-gift"
                    :label="detail.mode === 'one' ? '領取這份禮物' : '全部領取'"
                    :disabled="detail.mode === 'one' ? !selectedOption : !claimableCount"
                    :loading="submitting"
                    @click="detail.mode === 'one' ? confirmOpen = true : submit()"
                />
            </div>
        </section>

        <!-- 引導去商店買其他數位套件：領完的人排除領到的那盒、活動裡沒選的排前面；錯過的人（結束或送完）把活動的套件排前面 -->
        <DigitalKitShopSuggest
            v-if="shopSuggest"
            :title="shopSuggest.title"
            :description="shopSuggest.description"
            :exclude="shopSuggest.exclude"
            :prefer="festivalKitSlugs"
        />

        <ConfirmModal
            v-model="confirmOpen"
            title="確定領取這份禮物？"
            :description="selectedOption ? `每人限領一次，領取「${optionLabel(selectedOption)}」後就不能換成其他禮物。` : ''"
            confirm-label="確定領取"
            :loading="submitting"
            @confirm="submit"
        />
    </main>
    <div v-else-if="error" class="py-20 text-center text-steel-300">
        <template v-if="error.statusCode === 404">
            <p class="mb-4">找不到這個活動，可能已經結束。</p>
            <UButton to="/" color="primary" label="回首頁" />
        </template>
        <template v-else>
            <p class="mb-4">載入失敗，請稍後再試。</p>
            <UButton color="primary" label="重新載入" @click="refresh()" />
        </template>
    </div>
    <p v-else class="py-20 text-center text-steel-300" role="status">載入中…</p>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { FestivalGiftClaimResult, FestivalGiftOption, MyFestivalGiftStatus } from '~/types/festivalGift'
import { formatPeriodText } from '~/utils/coupon'
import { getLoginRoute } from '~/utils/safeRedirect'
import { getKitBoxArtUrl } from '~/utils/digitalKit'
import { describeFestivalGiftEndingSoon, getClaimedKitGiftPaths, getFestivalGiftOptionBlocker } from '~/utils/festivalGift'

// 節慶禮領取頁（公開，領取要登入且 Email 已驗證）：選項與能不能領由 server 判斷，這裡只負責顯示與送出
const route = useRoute()
const slug = String(route.params.slug)
const { user } = useUser()
const { formatDateYYYYMMDD } = useDate()
const { useFestivalGiftDetail, getMyFestivalGiftStatus, claimFestivalGift } = useFestivalGiftAPI()
const { claimedFestivalGifts, markFestivalGiftClaimed } = useFestivalGiftNotice()
const { unopened, setGiftNotice } = useGiftNotice()

const detailFetch = useFestivalGiftDetail(slug)
const { data: detail, error, refresh } = detailFetch
if (import.meta.server) {
    await detailFetch
    if (error.value?.statusCode === 404) setResponseStatus(useRequestEvent()!, 404)
}

// 登入者的狀態：只在瀏覽器端讀，換帳號時重讀；活動本身讀不到（不存在、已停用）時不讀，避免頁面顯示找不到之外又多跳一則錯誤通知
const status = ref<MyFestivalGiftStatus | null>(null)
const statusFailed = ref(false)
const justClaimed = ref(false)
watch([() => user.value?.id, () => !!detail.value], async ([userId, hasDetail]) => {
    status.value = null
    statusFailed.value = false
    justClaimed.value = false
    if (!userId || !hasDetail || !import.meta.client) return
    const result = await getMyFestivalGiftStatus(slug)
    if (user.value?.id !== userId) return
    status.value = result
    statusFailed.value = !result
    if (result?.claimed) markFestivalGiftClaimed(slug, result.claimed)
}, { immediate: true })

// 領過的內容：頭像提示已經讀到的（進行中的活動）先用，不必等這一頁的狀態；讀到這一頁的狀態後以它為準（含優惠券與領到的項目）
const claimed = computed<FestivalGiftClaimResult | null>(() => {
    if (status.value) return status.value.claimed
    const notice = user.value ? claimedFestivalGifts.value.find(item => item.slug === slug) : undefined
    return notice ? { kitGiftIds: notice.kitGiftIds, kitSlugs: notice.kitSlugs, couponIds: [], items: [] } : null
})
function kitButtonLabel(index: number, count: number) {
    const which = count > 1 ? `第 ${index + 1} 份` : ''
    return justClaimed.value ? `拆開${which}禮物` : `去拼裝${which}`
}
const claimedKitLinks = computed(() => claimed.value ? getClaimedKitGiftPaths(claimed.value.kitGiftIds, claimed.value.kitSlugs) : {})
const selectable = computed(() => detail.value?.mode === 'one' && detail.value.status === 'active' && !!status.value?.emailVerified && !claimed.value)

const optionBlocker = (option: FestivalGiftOption) => getFestivalGiftOptionBlocker(option, status.value?.ownedCouponIds ?? [])
const endingSoon = computed(() => detail.value?.status === 'active' ? describeFestivalGiftEndingSoon(detail.value.endsAt) : null)
const optionLabel = (option: FestivalGiftOption) => option.type === 'kit' ? `數位組裝模型「${option.kit.title}」` : `優惠券「${option.coupon.title}」`
const selected = ref<string | null>(null)
const selectedOption = computed(() => detail.value?.options.find(option => option.key === selected.value && !optionBlocker(option)) ?? null)
const claimableCount = computed(() => detail.value?.options.filter(option => !optionBlocker(option)).length ?? 0)

const festivalKitSlugs = computed(() => detail.value?.options.flatMap(option => option.type === 'kit' ? [option.kit.slug] : []) ?? [])
const shopSuggest = computed(() => {
    if (!detail.value) return null
    if (claimed.value) return { title: '喜歡的話，商店還有更多數位套件', description: '付款後直接派發到你的帳號，可以一次組好幾盒。', exclude: claimed.value.kitSlugs }
    const missed = detail.value.status === 'ended' || (detail.value.status === 'active' && detail.value.options.every(option => !option.available))
    return missed ? { title: '錯過了？數位套件在商店也買得到', description: '付款後直接派發到你的帳號。', exclude: [] } : null
})

const confirmOpen = ref(false)
const { submitting, submit } = useSubmitting(async () => {
    const result = await claimFestivalGift(slug, detail.value?.mode === 'one' ? selectedOption.value?.key ?? null : null)
    confirmOpen.value = false
    if (!result) {
        //可能剛好被領完或已經領過：重讀最新狀態（重讀也失敗時保留原本的狀態，按鈕不會消失）
        await refresh()
        const latest = await getMyFestivalGiftStatus(slug)
        if (latest) status.value = latest
        //在別的分頁或裝置領過了：頭像提示也一起拿掉
        if (latest?.claimed) markFestivalGiftClaimed(slug, latest.claimed)
        return
    }
    markFestivalGiftClaimed(slug, result)
    if (result.kitGiftIds.length) setGiftNotice(unopened.value + result.kitGiftIds.length)
    //只領到一盒套件時直接進拆禮盒
    if (result.kitGiftIds.length === 1 && !result.couponIds.length) {
        await navigateTo(`/User/Gifts/${result.kitGiftIds[0]}`)
        return
    }
    justClaimed.value = true
    if (status.value) status.value = { ...status.value, claimed: { createdAt: new Date().toISOString(), ...result } }
})

const { public: { siteUrl } } = useRuntimeConfig()
usePageSeo(() => {
    const firstKit = detail.value?.options.find(option => option.type === 'kit')
    return {
        title: detail.value?.title ?? '節慶禮',
        description: detail.value ? (detail.value.description || `${detail.value.title}：會員限定，期間內登入就能領取。`) : undefined,
        image: firstKit?.type === 'kit' ? `${siteUrl}${getKitBoxArtUrl(firstKit.kit.slug)}` : undefined,
    }
})
</script>
