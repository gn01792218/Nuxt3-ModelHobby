<template>
    <main class="mx-auto max-w-4xl">
        <NuxtLink to="/shop/cart" class="mb-3 inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 回購物車
        </NuxtLink>
        <SectionTitle title="結帳" icon="i-heroicons-credit-card" />
        <ShopCartAdjustedNotice v-if="ready && !checking && !loadFailed" v-model="adjustedNotices" class="mb-4" />
        <div v-if="!ready || checking" class="py-16 text-center text-steel-300">載入中…</div>
        <div v-else-if="loadFailed" class="py-16 text-center text-steel-300">
            <p class="mb-4">結帳資料載入失敗，請稍後再試。</p>
            <UButton color="primary" label="重新載入" @click="loadData" />
        </div>
        <div v-else-if="!lines.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">{{ allUnavailable ? '購物車裡的商品目前都無法購買，看看其他商品吧。' : '購物車裡沒有可購買的商品。' }}</p>
            <UButton to="/shop" color="primary" label="去逛逛商品" />
        </div>
        <div v-else-if="vacationText" class="py-16 text-center text-steel-300">
            <p class="mb-4">{{ vacationText }}。</p>
            <UButton to="/shop/cart" color="primary" label="回購物車" />
        </div>
        <div v-else-if="!allowedMethods.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">{{ MEETUP_PAUSED_MESSAGE }}。</p>
            <UButton to="/shop/cart" color="primary" label="回購物車" />
        </div>
        <form v-else class="mt-4 grid grid-cols-1 gap-6 md:grid-cols-[1fr_20rem]" novalidate @submit.prevent="submit">
            <div class="min-w-0 space-y-4">
                <UAlert v-if="!checkoutStatus?.paymentReady && !isMyship" color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle" :description="allowedMethods.includes(ShippingMethod.賣貨便) ? '賣家尚未設定收款帳號，暫時無法匯款下單，可改選 7-11 賣貨便。' : '賣家尚未設定收款帳號，暫時無法下單，請稍後再試或聯絡賣家。'" />
                <UAlert v-else-if="pendingFull" color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle">
                    <template #description>
                        您目前有 {{ checkoutStatus?.pendingOrders }} 筆尚未確認付款的訂單。{{ getPendingLimitMessage() }}。<NuxtLink to="/User/Orders" class="underline">前往我的訂單</NuxtLink>
                    </template>
                </UAlert>
                <UAlert v-else-if="heldQuantityError" color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle">
                    <template #description>
                        {{ heldQuantityError }}。<NuxtLink v-if="checkoutStatus?.heldQuantity" to="/User/Orders" class="underline">前往我的訂單</NuxtLink>
                    </template>
                </UAlert>
                <UAlert v-else-if="isMyship && myshipFull" color="ochre" variant="subtle" icon="i-heroicons-exclamation-triangle" :description="getMyshipPendingLimitMessage()" />

                <PanelCard class="space-y-3">
                    <h2 class="font-bold text-steel-50">取貨方式</h2>
                    <URadioGroup v-model="form.shippingMethod" :options="shippingOptions" :ui="{ fieldset: 'space-y-2' }" />
                    <p v-if="hasMeetupOnly" class="text-xs text-earth-200">購物車有僅限面交的商品，整筆訂單只能選面交。</p>
                    <p v-if="isMyship" class="text-xs text-earth-200">下單後賣家會開立 7-11 賣貨便賣場，連結會寄到您的 Email 並顯示在訂單頁；請在賣貨便選擇取件門市並以線上付款完成付款（不接受取貨付款），賣家確認付款後才出貨。</p>
                    <p v-if="isStorePickupShipping(form.shippingMethod) && amounts.itemsTotal > SHOP_RULES.cvsCompensationLimit" class="text-xs text-acent-300">
                        超商運送理賠上限約 NT$ {{ SHOP_RULES.cvsCompensationLimit.toLocaleString('en-US') }}，高單價商品建議選面交。
                    </p>
                </PanelCard>

                <PanelCard class="space-y-3">
                    <h2 class="font-bold text-steel-50">收件資訊</h2>
                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <UFormGroup label="收件人姓名" :hint="isCvs ? '需與證件相同，取貨時核對' : undefined">
                            <MyInput v-model="form.receiverName" autocomplete="name" :maxlength="RECEIVER_NAME_MAX_LENGTH" />
                        </UFormGroup>
                        <UFormGroup label="手機號碼">
                            <MyInput v-model="form.receiverPhone" type="tel" autocomplete="tel" inputmode="tel" placeholder="09xxxxxxxx" />
                        </UFormGroup>
                        <template v-if="isCvs">
                            <UFormGroup label="取件門市店號">
                                <MyInput v-model="form.cvsStoreId" inputmode="numeric" maxlength="7" placeholder="例如 123456" />
                            </UFormGroup>
                            <UFormGroup label="取件門市名稱">
                                <MyInput v-model="form.cvsStoreName" :maxlength="CVS_STORE_NAME_MAX_LENGTH" placeholder="例如 台中市府門市" />
                            </UFormGroup>
                            <p class="text-xs text-steel-300 sm:col-span-full">
                                查詢門市：
                                <a v-for="link in CVS_STORE_SEARCH_LINKS" :key="link.url" :href="link.url" target="_blank" rel="noopener noreferrer" class="mr-3 text-main-300 underline">{{ link.label }}</a>
                                門市填錯導致的退件由買家負擔。
                            </p>
                        </template>
                        <UFormGroup v-else-if="!isMyship" :label="`希望的面交區域／時段（限${SHOP_RULES.meetupCity}）`" class="sm:col-span-full">
                            <UTextarea v-model="form.meetupNote" :rows="2" autoresize :maxlength="MEETUP_NOTE_MAX_LENGTH" placeholder="例如：平日晚上 7 點後，台中火車站附近" />
                        </UFormGroup>
                        <UFormGroup label="備註（選填）" class="sm:col-span-full">
                            <UTextarea v-model="form.note" :rows="2" autoresize :maxlength="ORDER_NOTE_MAX_LENGTH" />
                        </UFormGroup>
                    </div>
                    <p class="text-xs text-steel-300">通知信會寄到您登入帳號的 Email。</p>
                </PanelCard>

                <ShopAddOnSuggestions :groups="addOnGroups" title="結帳前加購" />

                <ShopOrderCouponPicker v-model="coupon" v-model:pending="couponPending" :items="cartItems" :shipping-method="form.shippingMethod" />

                <PanelCard v-if="coin.balance > 0 && coin.maxUsePercent > 0" class="space-y-2">
                    <h2 class="flex items-center gap-1.5 font-bold text-steel-50"><CoinIcon />模幣折抵</h2>
                    <UCheckbox v-model="useCoins">
                        <template #label>
                            <span class="text-sm text-steel-200">使用模幣折抵（餘額 <CoinAmount :amount="coin.balance" /><template v-if="useCoins">，這筆折抵 NT$ {{ amounts.coinUsed.toLocaleString('en-US') }}</template>）</span>
                        </template>
                    </UCheckbox>
                    <p class="text-xs text-steel-300">1 模幣 = NT$ 1。每筆最多折抵商品金額（扣掉優惠後）的 {{ coin.maxUsePercent }}%，不折運費；用模幣折抵的金額不再回饋模幣。賣家確認收款前取消、逾期未付款或之後退款，模幣會退回。</p>
                </PanelCard>

                <PanelCard class="space-y-3">
                    <h2 class="font-bold text-steel-50">付款方式</h2>
                    <p v-if="isMyship" class="text-sm text-steel-200">7-11 賣貨便線上付款：收到賣場連結後請於 {{ SHOP_RULES.paymentDeadlineHours }} 小時內在賣貨便下單付款，賣家確認付款後才出貨。</p>
                    <p v-else class="text-sm text-steel-200">銀行轉帳：下單後在訂單頁顯示匯款帳號，請於 {{ SHOP_RULES.paymentDeadlineHours }} 小時內匯款並回報帳號末五碼，賣家確認入帳後才出貨或面交。</p>
                </PanelCard>

                <PanelCard>
                    <button type="button" class="flex w-full items-center justify-between font-bold text-steel-50" :aria-expanded="showNotice" @click="showNotice = !showNotice">
                        下單須知
                        <UIcon name="i-heroicons-chevron-down-20-solid" class="h-5 w-5 transition-transform motion-reduce:transition-none" :class="showNotice ? 'rotate-180' : ''" />
                    </button>
                    <CollapseSection :open="showNotice">
                        <div class="pt-3 text-steel-200"><ShopOrderNotice :methods="[form.shippingMethod]" /></div>
                    </CollapseSection>
                </PanelCard>
            </div>

            <PanelCard class="h-fit space-y-4">
                <h2 class="font-bold text-steel-50">訂單內容</h2>
                <ul class="space-y-2 text-sm">
                    <li v-for="line in lines" :key="line.listing.id" class="flex justify-between gap-3">
                        <div class="min-w-0">
                            <TruncateText :text="`${getListingTitle(line.listing)} × ${line.quantity}`" class="text-steel-200" />
                            <ShopAddOnLineNote :quantity="line.quantity" :add-on-quantity="pricingOf(line.listing.id).addOnQuantity" :add-on-discount="pricingOf(line.listing.id).addOnDiscount" :add-on-title="titleOf(line.listing.id)" />
                        </div>
                        <ShopAddOnLineSubtotal :unit-price="line.listing.price" :quantity="line.quantity" :add-on-discount="pricingOf(line.listing.id).addOnDiscount" class="font-normal" />
                    </li>
                </ul>
                <ShopOrderAmountSummary :items-total="amounts.itemsTotal" :add-on-saving="pricing.totalDiscount" :shipping-fee="amounts.shippingFee" :shipping-method="form.shippingMethod" :discount="amounts.discount" :coupon-title="coupon?.title" :coin-used="amounts.coinUsed" :total="amounts.total" />
                <div v-if="pricing.totalDiscount" class="space-y-1">
                    <p class="text-xs text-earth-200">{{ ADD_ON_CHECKOUT_NOTICE }}</p>
                    <ShopAddOnRulesButton />
                </div>
                <ShopKitGiftNotice :promotions="kitGifts" context="cart" />
                <CoinRewardNote :reward="coinReward" :coupon-reward="coupon?.coinBonus ?? 0" estimate />
                <PokeOrderChanceHint :amount="getOrderPokeAmount(amounts)" show-next />
                <PokeOrderPrizeList :prizes="pokePrizes" title="洞洞樂獎品會跟這筆訂單一起寄出">自己取消訂單或逾期未付款，獎品會作廢。</PokeOrderPrizeList>
                <p v-if="coupon" class="text-xs text-earth-200">賣家確認收款前取消訂單或逾期未付款，優惠券會退回；確認收款後退款不退還。</p>
                <UCheckbox v-model="form.agreeTerms">
                    <template #label>
                        <span class="text-sm text-steel-200">我已閱讀並同意 <button type="button" class="underline" @click.prevent="showTerms = true">服務條款</button> 與下單須知（不接受退換貨）</span>
                    </template>
                </UCheckbox>
                <p v-if="formError" class="text-sm text-acent-300" role="alert">{{ formError }}</p>
                <UButton type="submit" block size="lg" color="primary" label="確認下單" :loading="submitting" :disabled="!canSubmit" />
            </PanelCard>
        </form>
        <ShopTermsModal v-model="showTerms" @agree="form.agreeTerms = true" />
        <ConfirmModal v-model="confirmCoupon" title="確認使用優惠券下單" confirm-label="確認下單" :loading="submitting" @confirm="placeOrder">
            <p class="text-sm text-steel-600 dark:text-steel-300">這筆訂單會使用「{{ coupon?.title }}」折抵 NT$ {{ amounts.discount.toLocaleString('en-US') }}。</p>
            <p class="mt-2 text-sm font-bold text-acent-600 dark:text-acent-300">{{ COUPON_REFUND_NOTICE }}</p>
        </ConfirmModal>
    </main>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { CVS_STORE_SEARCH_LINKS, DEFAULT_SHIPPING_FEE_TABLE, SHOP_RULES, ShippingMethod, type ShippingFeeTable } from "~/data/shop"
import type { CouponOption } from "~/types/coupon"
import type { PokeOrderPrize } from "~/types/pokeGame"
import usePokeNotice from "~/composables/usePokeNotice"
import type { AddOnOffer } from "~/types/addOn"
import { ADD_ON_CHECKOUT_NOTICE } from "~/utils/addOn"
import type { CheckoutRequest, CheckoutStatus } from "~/types/order"
import type { PublicListingSummary } from "~/types/shop"
import { COUPON_REFUND_NOTICE } from "~/utils/coupon"
import type { CheckoutCoin } from "~/types/coin"
import { calculateOrderCoinReward } from "~/utils/coin"
import { getOrderPokeAmount } from "~/utils/pokeGame"
import { getShippingFee } from "~/utils/shippingFee"
import { getVacationBlockMessage, type ShopVacation } from "~/utils/shopVacation"
import {
    CVS_STORE_NAME_MAX_LENGTH, MEETUP_NOTE_MAX_LENGTH, ORDER_NOTE_MAX_LENGTH, RECEIVER_NAME_MAX_LENGTH,
    MEETUP_PAUSED_MESSAGE, calculateOrderAmounts, getAllowedShippingMethods, getHeldQuantityLimitMessage, getMyshipPendingLimitMessage, getPendingLimitMessage, getShippingMethodLabel, isCvsShipping, isMyshipShipping, isStorePickupShipping, parseCheckoutInput,
} from "~/utils/order"

// 結帳（限登入）：商品、價格與運費級距表每次進頁面都重抓最新資料，送出時 server 會再重新計算一次，金額不同就擋下
const { loaded, removeMany } = useCart()
const { getCheckoutData, createOrder } = useOrderAPI()
const router = useRouter()
const { clearPokePendingPrizes } = usePokeNotice()

const listings = ref<PublicListingSummary[]>([])
const addOnOffers = ref<AddOnOffer[]>([])
const feeTable = ref<ShippingFeeTable | null>(null)
const siteVacation = ref<ShopVacation | null>(null)
const pokePrizes = ref<PokeOrderPrize[]>([])
const coin = ref<CheckoutCoin>({ balance: 0, rewardPercent: 0, maxUsePercent: 0 })
const checkoutStatus = ref<CheckoutStatus | null>(null)
const dataLoaded = ref(false)
const loadFailed = ref(false)
const ready = computed(() => loaded.value && dataLoaded.value)

async function loadData() {
    dataLoaded.value = false
    loadFailed.value = false
    //商品、結帳狀態、運費表、加購活動與全站休假設定由同一支 API 一次回傳（一次登入驗證、一次資料庫批次查詢）
    //任何一份失敗都不顯示表單：加購活動缺了照原價送出會跟 server 算的金額不同、結帳狀態缺了不能誤報成「賣家尚未設定收款帳號」，一律顯示重新載入
    //全站休假設定讀取失敗時 server 當作沒休假回 null，送出時 server 會以最新設定再檢查
    const data = await getCheckoutData()
    loadFailed.value = !data
    listings.value = data?.listings ?? []
    addOnOffers.value = data?.addOnOffers ?? []
    checkoutStatus.value = data?.status ?? null
    feeTable.value = data?.feeTable ?? null
    siteVacation.value = data?.siteVacation ?? null
    pokePrizes.value = data?.pokePrizes ?? []
    coin.value = data?.coin ?? { balance: 0, rewardPercent: 0, maxUsePercent: 0 }
    dataLoaded.value = true
}
onMounted(loadData)

//買不到或數量不足的商品從購物車移除或調降並提示是哪一件，結帳頁只結可買的部分（送出失敗重抓資料後也會再核對一次）
const { reconciled, notices: adjustedNotices, allUnavailable, checking } = useCartReconcile(listings, computed(() => ready.value && !loadFailed.value))
const lines = computed(() => reconciled.value.lines)
const { forCart } = useKitGiftPromotions()
const kitGifts = computed(() => forCart(lines.value.map(line => line.listing.id)))
//商店或賣家休假中不能結帳，改顯示原因與回購物車
const vacationText = computed(() => getVacationBlockMessage(siteVacation.value, lines.value.map(line => line.listing), getListingTitle))
const { pricing, pricingOf, titleOf, itemsTotal } = useAddOnPricing(lines, addOnOffers)
//最後加購區：加入後購物車、金額與優惠券試算跟著更新
const { groups: addOnGroups } = useCartAddOnGroups(pricing, addOnOffers, listings)

const hasMeetupOnly = computed(() => lines.value.some(line => line.listing.meetupOnly))
//只提供站長啟用的取貨方式（每次進頁面重抓）；僅限面交的商品遇到面交暫停時沒有可選的方式，改顯示無法結帳
const allowedMethods = computed(() => getAllowedShippingMethods(lines.value.map(line => line.listing), feeTable.value ? getEnabledShippingMethods(feeTable.value) : []))
// 選項直接標出這筆訂單的運費（依目前商品金額算）與付款方式；運費表還沒載入時先不顯示金額
function getShippingOptionFeeText(method: ShippingMethod): string {
    if (method === ShippingMethod.面交) return '免運'
    if (!feeTable.value) return ''
    const fee = getShippingFee(method, itemsTotal.value, feeTable.value)
    return fee === 0 ? '免運' : `運費 NT$ ${fee.toLocaleString('en-US')}`
}
const shippingOptions = computed(() => allowedMethods.value.map(method => ({
    value: method,
    label: `${getShippingMethodLabel(method)}（${[getShippingOptionFeeText(method), method === ShippingMethod.賣貨便 ? '在賣貨便線上付款' : '匯款'].filter(Boolean).join('，')}）`,
})))

const form = ref({
    shippingMethod: ShippingMethod.面交 as ShippingMethod,
    receiverName: '',
    receiverPhone: '',
    cvsStoreId: '',
    cvsStoreName: '',
    meetupNote: '',
    note: '',
    agreeTerms: false,
})
watch(allowedMethods, (methods) => {
    if (methods.length && !methods.includes(form.value.shippingMethod)) form.value.shippingMethod = methods[0]
})
const isCvs = computed(() => isCvsShipping(form.value.shippingMethod))
const isMyship = computed(() => isMyshipShipping(form.value.shippingMethod))
const cartItems = computed(() => lines.value.map(line => ({ listingId: line.listing.id, quantity: line.quantity })))
const coupon = ref<CouponOption | null>(null)
const couponPending = ref(false)
//模幣預設能折多少就折多少（可取消勾選），上限與餘額以結帳資料帶來的最新設定計算，下單時 server 再算一次
const useCoins = ref(true)
//運費表載入失敗時整個表單不顯示（loadFailed），預設表只是讓型別不為 null，不會顯示給買家
const amounts = computed(() => calculateOrderAmounts(
    lines.value.map(line => ({ unitPrice: line.listing.price, quantity: line.quantity, addOnDiscount: pricingOf(line.listing.id).addOnDiscount })),
    form.value.shippingMethod, feeTable.value ?? DEFAULT_SHIPPING_FEE_TABLE, coupon.value?.discount ?? 0,
    { balance: useCoins.value ? coin.value.balance : 0, maxUsePercent: coin.value.maxUsePercent },
))
//訂單完成後回饋的模幣（試算，下單時 server 以最新設定算好記在訂單上）：優惠折抵用試算回來的各商品分攤
const coinReward = computed(() => calculateOrderCoinReward(
    lines.value.map(line => ({
        amount: line.listing.price * line.quantity - pricingOf(line.listing.id).addOnDiscount,
        discountShare: coupon.value?.shares.find(share => share.listingId === line.listing.id)?.share ?? 0,
        quantity: line.quantity,
        coinReward: line.listing.coinReward ?? null,
    })),
    amounts.value.coinUsed,
    coin.value.rewardPercent,
))

const showNotice = ref(false)
const formError = ref('')
const submitting = ref(false)
const pendingFull = computed(() => !!checkoutStatus.value && checkoutStatus.value.pendingOrders >= checkoutStatus.value.maxPendingOrders)
//賣貨便在賣貨便付款，不需要收款帳號
const myshipFull = computed(() => !!checkoutStatus.value && checkoutStatus.value.pendingMyshipOrders >= checkoutStatus.value.maxPendingMyshipOrders)
//尚未確認付款的訂單加上這筆的件數超過上限時，提早說明原因並擋下送出（server 下單時再檢查一次）
const heldQuantityError = computed(() => checkoutStatus.value ? getHeldQuantityLimitMessage(checkoutStatus.value.heldQuantity, lines.value.reduce((sum, line) => sum + line.quantity, 0)) : null)
const canSubmit = computed(() => (!!checkoutStatus.value?.paymentReady || isMyship.value) && !pendingFull.value && !heldQuantityError.value && !(isMyship.value && myshipFull.value) && !submitting.value && !couponPending.value)

const confirmCoupon = ref(false)
const showTerms = ref(false)
function buildPayload(): CheckoutRequest {
    return {
        ...form.value,
        items: cartItems.value,
        expectedTotal: amounts.value.total,
        coupon: coupon.value ? { id: coupon.value.id, code: coupon.value.code } : null,
        useCoins: useCoins.value && coin.value.balance > 0,
    }
}

// 用優惠券下單前再跳一次確認：下單即算使用、確認收款後退款不退還，讓買家審慎下單
function submit() {
    if (!canSubmit.value) return
    const parsed = parseCheckoutInput(buildPayload())
    formError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    if (coupon.value) confirmCoupon.value = true
    else placeOrder()
}

async function placeOrder() {
    const payload = buildPayload()
    submitting.value = true
    const result = await createOrder(payload)
    submitting.value = false
    confirmCoupon.value = false
    if (!result) {
        //價格、庫存變動等錯誤已由 API 層提示，重抓最新資料讓畫面跟著更新
        await loadData()
        return
    }
    removeMany(payload.items.map(item => item.listingId))
    //等著寄的洞洞樂獎品已附到這筆訂單：頭像選單與商店提示先清掉
    clearPokePendingPrizes()
    await router.push(`/shop/order/${result.orderNo}`)
}

usePageSeo(() => ({ title: '結帳' }))
</script>
