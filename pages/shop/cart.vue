<template>
    <main class="mx-auto max-w-4xl">
        <NuxtLink to="/shop" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 繼續逛商品
        </NuxtLink>
        <SectionTitle title="購物車" icon="i-heroicons-shopping-cart" />
        <ShopCartAdjustedNotice v-if="!checking" v-model="adjustedNotices" class="mt-4" />
        <ShopCartAdjustedNotice v-model="addOnLostNotices" class="mt-4" />
        <ShopVacationNotice v-if="activeSiteVacation && lines.length" class="mt-4" :active="activeSiteVacation" hint="購物車會保留，恢復營業後即可結帳" />
        <PokePendingPrizeBanner class="mt-4" />
        <CouponPromotionList v-if="lines.length" class="mt-4" title="結帳可用的優惠" />
        <!-- 購物車存在瀏覽器，讀回並核對最新商品資料前顯示載入中 -->
        <div v-if="!ready || checking" class="py-16 text-center text-steel-300">載入中…</div>
        <div v-else-if="!lines.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">{{ allUnavailable ? '購物車裡的商品目前都無法購買，看看其他商品吧。' : '購物車是空的。' }}</p>
            <UButton to="/shop" color="primary" label="去逛逛商品" />
        </div>
        <div v-else class="mt-4 grid grid-cols-1 items-start gap-6 md:grid-cols-[1fr_18rem]">
            <div class="min-w-0 space-y-4">
                <PanelCard>
                    <ul class="divide-y divide-steel-500/30">
                        <li v-for="line in lines" :key="line.listing.id" class="flex items-center gap-3 py-3">
                            <NuxtLink :to="`/shop/${line.listing.id}`" class="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-olive-950">
                                <ModelCoverImage :model="line.listing.model" :src="getListingImages(line.listing)[0]" :finish-fallback="false" :alt="getListingTitle(line.listing)" sizes="80px" />
                            </NuxtLink>
                            <div class="min-w-0 flex-1 space-y-1">
                                <NuxtLink :to="`/shop/${line.listing.id}`" class="hover:underline">
                                    <TruncateText :text="getListingTitle(line.listing)" class="text-sm font-bold text-steel-50" />
                                </NuxtLink>
                                <p class="text-sm text-steel-200">NT$ {{ line.listing.price.toLocaleString('en-US') }}</p>
                                <ShopAddOnLineNote :quantity="line.quantity" :add-on-quantity="pricingOf(line.listing.id).addOnQuantity" :add-on-discount="pricingOf(line.listing.id).addOnDiscount" :add-on-title="titleOf(line.listing.id)" />
                                <p v-if="line.listing.meetupOnly" class="text-xs" :class="meetupEnabled ? 'text-earth-200' : 'font-bold text-acent-300'">僅限面交（{{ SHOP_RULES.meetupCity }}）{{ meetupEnabled ? '' : '，面交暫停中，請先移除才能結帳' }}</p>
                                <p v-if="sellerVacationNote(line.listing)" class="text-xs font-bold text-ochre-300">{{ sellerVacationNote(line.listing) }}</p>
                                <div class="flex items-center gap-2">
                                    <MySelect :model-value="line.quantity" :options="quantityOptions(line.available)" size="xs" class="w-24" :aria-label="`${getListingTitle(line.listing)}的數量`"
                                        @update:model-value="(value: number) => changeCart(() => setQuantity(line.listing.id, value))" />
                                    <UButton size="xs" color="gray" variant="ghost" class="text-steel-200 hover:bg-steel-700/50 hover:text-steel-50 dark:text-steel-200 dark:hover:bg-steel-700/50" icon="i-heroicons-trash" label="移除" @click="changeCart(() => remove(line.listing.id))" />
                                </div>
                            </div>
                            <ShopAddOnLineSubtotal :unit-price="line.listing.price" :quantity="line.quantity" :add-on-discount="pricingOf(line.listing.id).addOnDiscount" />
                        </li>
                    </ul>
                </PanelCard>
                <!-- 優惠券差一點消費就能用時，提示還差多少並引導回商店湊單 -->
                <PanelCard v-if="couponSpendHints.length" class="space-y-2">
                    <h2 class="font-bold text-steel-50">再買一點就能用優惠</h2>
                    <CouponSpendHint :items="couponSpendHints" />
                </PanelCard>
                <ShopAddOnSuggestions :groups="addOnGroups" title="加購推薦" />
                <ShopKitGiftNotice :promotions="kitGifts" context="cart" />
            </div>
            <PanelCard class="space-y-3">
                <div class="flex justify-between text-sm"><span class="text-steel-300">商品總額</span><span class="font-bold text-steel-50">NT$ {{ itemsTotal.toLocaleString('en-US') }}</span></div>
                <div v-if="pricing.totalDiscount" class="flex flex-wrap items-center justify-between gap-x-3 text-sm">
                    <span class="text-olive-200">已含加購優惠，共省 NT$ {{ pricing.totalDiscount.toLocaleString('en-US') }}</span>
                    <ShopAddOnRulesButton />
                </div>
                <CoinRewardNote :reward="coinReward" estimate />
                <p v-if="addOnStatus === 'error'" class="text-xs text-earth-200">加購優惠暫時無法載入，結帳時會重新計算。</p>
                <p class="text-xs text-steel-300">{{ shippingFeeText }}</p>
                <p v-if="meetupBlocked" class="text-xs font-bold text-acent-300" role="alert">{{ MEETUP_PAUSED_MESSAGE }}。</p>
                <p v-else-if="hasMeetupOnly" class="text-xs text-earth-200">購物車有僅限面交的商品，整筆訂單只能選面交（{{ SHOP_RULES.meetupCity }}）。</p>
                <p v-if="quantityLimitText" class="text-xs font-bold text-acent-300" role="alert">{{ quantityLimitText }}。</p>
                <p v-if="vacationText" class="text-xs font-bold text-ochre-300" role="alert">{{ vacationText }}。</p>
                <UButton v-if="meetupBlocked || quantityLimitText || vacationText" block size="lg" color="gray" icon="i-heroicons-credit-card" label="前往結帳" disabled />
                <UButton v-else block size="lg" color="primary" icon="i-heroicons-credit-card" :label="user ? '前往結帳' : '登入後結帳'" :to="user ? '/shop/checkout' : getLoginRoute('/shop/checkout')" />
                <p v-if="!meetupBlocked" class="text-xs text-steel-300">{{ paymentText }}，賣家確認收款後才出貨或面交。</p>
            </PanelCard>
        </div>
    </main>
</template>

<script setup lang="ts">
import useShopAPI from "~/composables/api/useShopAPI"
import { SHOP_RULES, ShippingMethod } from "~/data/shop"
import { MAX_ITEM_QUANTITY, MEETUP_PAUSED_MESSAGE, getHeldQuantityLimitMessage } from "~/utils/order"
import { getAddOnLostNotices } from "~/utils/addOn"
import { VacationKind, getVacationBlockMessage, getVacationReturnText } from "~/utils/shopVacation"
import type { PublicListingSummary } from "~/types/shop"

const { user } = useUser()
const { loaded, setQuantity, remove } = useCart()
const { useCartListings, useAddOnOffers } = useShopAPI()
//公開商品列表（每次進購物車都重抓，不沿用首頁、商店的快取）：只含上架中且還有剩餘數量的商品，購物車裡不在列表的就是買不到了
const { data: listings, status } = useCartListings()

const ready = computed(() => loaded.value && status.value !== 'pending' && status.value !== 'idle')
//買不到或數量超過剩餘數量的商品：從購物車移除或調降，並在上方提示是哪一件
const { reconciled, notices: adjustedNotices, allUnavailable, checking } = useCartReconcile(
    computed(() => listings.value ?? []),
    computed(() => ready.value && status.value !== 'error'),
)
const lines = computed(() => reconciled.value.lines)
const { forCart } = useKitGiftPromotions()
const kitGifts = computed(() => forCart(lines.value.map(line => line.listing.id)))
//單筆就超過尚未確認付款的件數上限時，在購物車就說明原因並擋下結帳（已有的待付款訂單件數在結帳頁另外檢查）
const quantityLimitText = computed(() => getHeldQuantityLimitMessage(0, lines.value.reduce((sum, line) => sum + line.quantity, 0)))
//加購價：購物車同時有活動商品與加購品時自動套用；載入失敗時照原價（結帳頁會重抓並以 server 計算為準）
const { data: addOnOffers, status: addOnStatus } = useAddOnOffers()
const { pricing, pricingOf, titleOf, itemsTotal } = useAddOnPricing(lines, computed(() => addOnOffers.value ?? []))
//模幣回饋試算：以加購價後的金額計算，優惠券與模幣折抵到結帳頁才知道（結帳頁與下單時以最新設定為準）
const { siteSettings } = useSiteSettings()
const coinReward = computed(() => calculateOrderCoinReward(
    lines.value.map(line => ({
        amount: line.listing.price * line.quantity - pricingOf(line.listing.id).addOnDiscount,
        discountShare: 0,
        quantity: line.quantity,
        coinReward: line.listing.coinReward ?? null,
    })),
    0,
    siteSettings.value.coinRewardPercent,
))
//加購推薦與解鎖進度：購物車裡的活動商品還能用加購價帶走的商品
const { groups: addOnGroups } = useCartAddOnGroups(pricing, computed(() => addOnOffers.value ?? []), computed(() => listings.value ?? []))
// 改數量或移除後，失去加購價的商品（例如移除了活動商品）在上方提示恢復原價；每次變動重算，只顯示這次的變化
const addOnLostNotices = ref<string[]>([])
function changeCart(action: () => void) {
    const before = pricing.value
    action()
    addOnLostNotices.value = getAddOnLostNotices(before, pricing.value, (id) => {
        const listing = lines.value.find(line => line.listing.id === id)?.listing
        return listing ? getListingTitle(listing) : '商品'
    })
}
const hasMeetupOnly = computed(() => lines.value.some(line => line.listing.meetupOnly))
const { feeTable, enabledMethods, meetupEnabled } = useEnabledShippingMethods()
//只列這筆訂單能選的取貨方式（站長啟用、且沒有僅限面交的商品擋住）；僅限面交的商品遇到面交暫停時無法結帳
const allowedMethods = computed(() => getAllowedShippingMethods(lines.value.map(line => line.listing), enabledMethods.value))
const meetupBlocked = computed(() => hasMeetupOnly.value && !meetupEnabled.value)
//商店或賣家休假中：購物車照常保留，但停用結帳；全站休假在上方顯示說明，賣家休假標在各商品上
const { siteVacation, activeSiteVacation, getListingVacation, refresh: refreshVacation } = useShopVacation()
//全站休假設定在這次瀏覽會沿用第一次抓到的，進購物車時重抓，站長恢復營業後不用重新整理就能結帳
onMounted(refreshVacation)
const vacationText = computed(() => getVacationBlockMessage(siteVacation.value, lines.value.map(line => line.listing), getListingTitle))
function sellerVacationNote(listing: PublicListingSummary): string {
    const active = getListingVacation(listing)
    if (active?.kind !== VacationKind.Seller) return ''
    const returnText = getVacationReturnText(active.vacation)
    return `賣家休假中${returnText ? `（${returnText}）` : ''}，請先移除才能結帳`
}
//優惠券湊單提示：只差最低消費的券
const { hints: couponSpendHints } = useCartCouponSpendHints(
    computed(() => lines.value.map(line => ({ listingId: line.listing.id, quantity: line.quantity }))),
    itemsTotal,
    computed(() => allowedMethods.value[0]),
)
//運費表載入失敗時只說依級距計算，不顯示金額
const shippingFeeText = computed(() => {
    const methods = allowedMethods.value
    const cvsMethods = pickCvsShippingMethods(methods)
    const minCvsFee = feeTable.value ? getMinCvsShippingFee(feeTable.value, cvsMethods) : null
    const parts = [
        methods.includes(ShippingMethod.面交) ? '面交免運' : '',
        cvsMethods.length ? `${cvsMethods.map(method => getShippingMethodLabel(method)).join('／')}依商品總額${minCvsFee === null ? '級距' : ` NT$ ${minCvsFee} 起`}` : '',
        methods.includes(ShippingMethod.賣貨便) ? `7-11 賣貨便每筆固定${feeTable.value ? ` NT$ ${feeTable.value[ShippingMethod.賣貨便]}` : ''}` : '',
    ].filter(Boolean)
    return `運費於結帳時依取貨方式計算：${parts.join('；')}${cvsMethods.length || methods.includes(ShippingMethod.賣貨便) ? '，整筆訂單收一次' : ''}。`
})
const paymentText = computed(() => {
    const methods = allowedMethods.value
    const hasMyship = methods.includes(ShippingMethod.賣貨便)
    if (!methods.some(method => !isMyshipShipping(method))) return '在 7-11 賣貨便線上付款'
    return hasMyship ? '以銀行轉帳付款，或選 7-11 賣貨便在賣貨便線上付款' : '以銀行轉帳付款'
})

function quantityOptions(available: number) {
    return Array.from({ length: Math.min(available, MAX_ITEM_QUANTITY) }, (_, index) => ({ label: `${index + 1} 件`, value: index + 1 }))
}

usePageSeo(() => ({ title: '購物車' }))
</script>
