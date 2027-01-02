<template>
    <main v-if="kit" class="mx-auto max-w-5xl">
        <NuxtLink :to="SHOP_DIGITAL_TAB_ROUTE" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 回數位套件列表
        </NuxtLink>
        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section class="min-w-0">
                <DigitalKitBoxArt :slug="kit.slug" :title="kit.title" eager class="w-full rounded-md" />
            </section>
            <section class="min-w-0 space-y-4">
                <div class="flex items-start justify-between gap-3">
                    <div class="space-y-1">
                        <span class="inline-block rounded-sm bg-main-700 px-2 py-0.5 text-xs font-bold text-main-50">數位套件</span>
                        <h1 class="text-xl font-black text-steel-50 sm:text-2xl">{{ kit.title }}</h1>
                    </div>
                    <ShareButton class="shrink-0 pt-1" :name="kit.title" />
                </div>
                <p class="text-steel-200">{{ kit.summary }}</p>
                <ShopKitPrice :kit="kit" size="lg" class="flex" />
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt class="text-steel-400">難度</dt>
                    <dd><DigitalKitDifficulty :value="kit.difficulty" :label="false" /></dd>
                    <dt class="text-steel-400">零件</dt>
                    <dd class="text-steel-100">{{ kit.partCount }} 個</dd>
                    <dt class="text-steel-400">可動部位</dt>
                    <dd class="text-steel-100">{{ kit.movableParts.length ? kit.movableParts.join('、') : '無' }}</dd>
                    <dt class="text-steel-400">水貼</dt>
                    <dd class="text-steel-100">{{ kit.decalCount }} 款</dd>
                    <dt class="text-steel-400">取得方式</dt>
                    <dd class="text-steel-100">確認入帳後派發到你的帳號，線上剪零件、組裝、上色、貼水貼、擺姿勢</dd>
                </dl>
                <UAlert color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle" :title="KIT_NO_REFUND_NOTICE" :description="kit.price !== null ? '數位商品派發後就能開始組裝，因此無法退款，請確認後再購買。' : `數位商品派發後就能開始組裝，用${COIN_NAME}兌換後不會退回${COIN_NAME}，請確認後再兌換。`" />

                <UButton v-if="kit.soldOut" block size="lg" color="gray" disabled label="已售完" />
                <template v-else>
                    <ShopVacationNotice v-if="activeSiteVacation" :active="activeSiteVacation" :hint="`恢復營業後即可${actionName}`" />
                    <UButton v-if="!user" block size="lg" color="primary" icon="i-heroicons-user" :label="`登入後${actionName}`" :to="getLoginRoute(route.fullPath)" />
                    <p v-else-if="!emailVerified" class="rounded-md bg-steel-900/60 p-3 text-sm text-steel-200 ring-1 ring-steel-500/30">
                        {{ actionName }}數位套件需要先完成 Email 驗證（套件會派發到這個帳號），請到信箱完成驗證後重新整理這一頁。
                    </p>
                    <template v-else>
                        <UButton v-if="kit.price !== null" block size="lg" color="primary" icon="i-heroicons-shopping-bag" label="購買" :disabled="!!activeSiteVacation" @click="showCheckout = true" />
                        <ShopKitCoinRedeem v-if="kit.coinPrice !== null" :kit="{ ...kit, coinPrice: kit.coinPrice }" :disabled="!!activeSiteVacation" />
                    </template>
                    <p v-if="kit.price !== null" class="text-xs text-steel-300">獨立結帳、只接受銀行轉帳，不會放進購物車；免運費，不適用優惠券與加購。</p>
                </template>
            </section>
        </div>

        <section v-if="kit.saleNote" class="mt-8">
            <h2 class="mb-2 text-lg font-bold text-steel-100">商品說明</h2>
            <p class="max-w-[40em] whitespace-pre-line text-steel-200">{{ kit.saleNote }}</p>
        </section>

        <section class="mt-8 rounded-xl bg-steel-900/60 p-4 text-steel-200 ring-1 ring-steel-500/30 sm:p-6">
            <h2 class="mb-3 text-lg font-bold text-steel-100">購買須知</h2>
            <ul class="list-disc space-y-1 pl-5 text-sm leading-relaxed">
                <template v-if="kit.price !== null">
                    <li>下單後 {{ SHOP_RULES.paymentDeadlineHours }} 小時內匯款並到訂單頁回報，逾期訂單會自動取消。</li>
                    <li>賣家確認入帳後，套件直接派發到下單的帳號並寄信通知，不需要收件資料，也沒有運費。</li>
                    <li>買好幾份時，每份都是獨立的一盒，可以各自組裝、塗裝。</li>
                    <li class="font-bold text-acent-300">{{ KIT_NO_REFUND_NOTICE }}；付款前可以在訂單頁取消。</li>
                </template>
                <template v-if="kit.coinPrice !== null">
                    <li>用{{ COIN_NAME }}兌換時一次兌換一盒，當下扣除{{ COIN_NAME }}並派發到你的帳號、寄信通知，可以到「我的禮物」開始組裝。</li>
                    <li class="font-bold text-acent-300">用{{ COIN_NAME }}兌換後不會退回{{ COIN_NAME }}。</li>
                </template>
            </ul>
        </section>
        <ShopKitCheckoutModal v-if="user && emailVerified && kit.price !== null" v-model="showCheckout" :kit="kit" />
    </main>
    <div v-else-if="error" class="py-20 text-center text-steel-300">
        <template v-if="error.statusCode === 404">
            <p class="mb-4">找不到這盒套件，可能已經下架。</p>
            <UButton :to="SHOP_DIGITAL_TAB_ROUTE" color="primary" label="回數位套件列表" />
        </template>
        <template v-else>
            <p class="mb-4">商品載入失敗，請稍後再試。</p>
            <div class="flex justify-center gap-3">
                <UButton color="primary" label="重新載入" :loading="status === 'pending'" @click="refresh()" />
                <UButton to="/shop" color="gray" label="回商品列表" />
            </div>
        </template>
    </div>
    <ShopListingDetailSkeleton v-else />
</template>

<script setup lang="ts">
import useKitShopAPI from "~/composables/api/useKitShopAPI"
import { SHOP_RULES } from "~/data/shop"
import { getKitBoxArtUrl } from "~/utils/digitalKit"
import { KIT_NO_REFUND_NOTICE, SHOP_DIGITAL_TAB_ROUTE } from "~/utils/kitShop"
import { COIN_NAME } from "~/utils/coin"

// 商店的數位套件商品頁：封繪、難度、零件數、可動部位、水貼數與說明（不提供 3D 預覽），登入且 Email 已驗證才能購買或用模幣兌換；沒有現金售價的只能用模幣兌換
const route = useRoute()
const slug = String(route.params.slug)
const { useShopKit } = useKitShopAPI()
const kitFetch = useShopKit(slug)
const { data: kit, error, status, refresh } = kitFetch
//找不到（下架）時 SSR 回 404 狀態碼，只在伺服器等，不擋瀏覽器端換頁
if (import.meta.server) {
    await kitFetch
    if (error.value?.statusCode === 404) setResponseStatus(useRequestEvent()!, 404)
}

const user = useSupabaseUser()
const emailVerified = computed(() => !!user.value?.email_confirmed_at)
const { activeSiteVacation } = useShopVacation()
const showCheckout = ref(false)
//按鈕與提示的動詞：只能用模幣兌換的說「兌換」，兩種都可以說「購買或兌換」
const actionName = computed(() => !kit.value || kit.value.coinPrice === null ? '購買' : kit.value.price === null ? '兌換' : '購買或兌換')

const { public: { siteUrl } } = useRuntimeConfig()
usePageSeo(() => ({
    title: kit.value ? `${kit.value.title} | 數位套件` : '數位套件',
    description: kit.value ? `${kit.value.title}：${kit.value.summary}` : undefined,
    image: kit.value ? `${siteUrl}${getKitBoxArtUrl(kit.value.slug)}` : undefined,
}))
</script>
