<template>
    <main class="mx-auto max-w-3xl space-y-4">
        <NuxtLink to="/User/Orders" class="inline-flex items-center gap-1 text-sm text-steel-300 hover:text-steel-100">
            <UIcon name="i-heroicons-arrow-left" /> 我的訂單
        </NuxtLink>
        <div v-if="loading" class="py-16 text-center text-steel-300">載入中…</div>
        <div v-else-if="!detail" class="py-16 text-center text-steel-300">
            <p class="mb-4">找不到這筆訂單，請確認登入的帳號是否正確。</p>
            <UButton to="/User/Orders" color="primary" label="回我的訂單" />
        </div>
        <template v-else>
            <PanelCard class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h1 class="flex items-center gap-2 text-lg font-black text-steel-50">訂單 {{ order!.orderNo }}<ShopOrderDigitalBadge v-if="digital" /></h1>
                    <ShopOrderStatusBadge :status="order!.status" />
                </div>
                <p class="text-sm text-steel-200">{{ getBuyerOrderHint(order!) }}</p>
                <p class="text-xs text-steel-300">下單時間：{{ formatOrderTime(order!.createdAt) }}</p>
                <p v-if="order!.cancelReason" class="text-sm text-acent-300">原因：{{ order!.cancelReason }}</p>
                <p v-if="digital && isOrderOpen(order!.status)" class="text-xs font-bold text-acent-300">{{ KIT_NO_REFUND_NOTICE }}；付款前可以取消訂單。</p>
                <!-- 數位套件派發後：直接到我的禮物拆開 -->
                <UButton v-if="digital && order!.status === OrderStatus.已完成" to="/User/Gifts" color="primary" icon="i-heroicons-gift" label="到我的禮物拆開套件" />
                <div v-if="actions.length" class="flex flex-wrap gap-2">
                    <UButton v-if="actions.includes(OrderAction.回報匯款)" color="primary" icon="i-heroicons-banknotes" label="回報匯款" @click="showTransfer = true" />
                    <UButton v-if="actions.includes(OrderAction.回報補匯)" color="primary" icon="i-heroicons-banknotes" :label="order!.extraTransferLast5 ? '重新回報補匯' : '回報補匯運費'" @click="showExtraTransfer = true" />
                    <UButton v-if="actions.includes(OrderAction.確認收貨)" color="primary" icon="i-heroicons-check-circle" label="確認收貨" @click="confirmAction = OrderAction.確認收貨" />
                    <UButton v-if="actions.includes(OrderAction.買家取消)" color="gray" variant="soft" icon="i-heroicons-x-circle" label="取消訂單" @click="confirmAction = OrderAction.買家取消" />
                </div>
            </PanelCard>

            <PanelCard class="space-y-3">
                <h2 class="font-bold text-steel-50">訂單進度</h2>
                <ShopOrderTimeline :order="order!" />
            </PanelCard>

            <ShopOrderPaymentInfoCard v-if="detail.paymentInfo" :info="detail.paymentInfo"
                :amount="order!.status === OrderStatus.待付款 ? order!.total : order!.extraShippingFee"
                :deadline="order!.status === OrderStatus.待付款 ? order!.expiresAt : null" />

            <ShopOrderMyshipPayCard v-if="order!.status === OrderStatus.待付款 && isMyshipShipping(order!.shippingMethod)"
                :url="order!.myshipUrl" :amount="order!.total" :deadline="order!.expiresAt" />

            <PanelCard v-if="order!.transferLast5" class="space-y-2">
                <h2 class="font-bold text-steel-50">匯款回報</h2>
                <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InfoItem label="帳號末五碼" :value="order!.transferLast5" />
                    <InfoItem label="匯款時間" :value="formatOrderTime(order!.transferAt)" />
                    <InfoItem v-if="order!.extraTransferLast5" label="補匯運費末五碼" :value="`${order!.extraTransferLast5}（${formatOrderTime(order!.extraTransferAt)}）`" />
                </dl>
            </PanelCard>

            <PanelCard class="space-y-3">
                <h2 class="font-bold text-steel-50">訂購商品</h2>
                <ShopOrderItemList :items="order!.items" />
                <ShopOrderAmountSummary :items-total="order!.itemsTotal" :add-on-saving="getOrderAddOnSaving(order!.items)" :shipping-fee="order!.shippingFee" :shipping-method="order!.shippingMethod"
                    :discount="order!.discount" :coupon-title="order!.couponTitle" :coin-used="order!.coinUsed" :extra-shipping-fee="order!.extraShippingFee" :extra-fee-note="order!.extraFeeNote" :total="order!.total" />
                <CoinRewardNote :reward="order!.coinReward" :coupon-reward="order!.couponCoinReward" :awarded="order!.status === OrderStatus.已完成" :voided="order!.status === OrderStatus.已取消 || order!.status === OrderStatus.已退款" />
                <PokeOrderChanceHint :amount="getOrderPokeAmount(order!)" :paid="!!order!.paidAt || order!.status === OrderStatus.已取消" :awarded="detail?.pokeChances" />
                <PokeOrderPrizeList :prizes="detail?.pokePrizes ?? []" :title="pokePrizeTitle" />
            </PanelCard>

            <PanelCard class="space-y-3">
                <h2 class="font-bold text-steel-50">{{ digital ? '取得方式' : '收件與取貨' }}</h2>
                <ShopOrderDeliveryInfo :order="order!" />
            </PanelCard>

            <ShopOrderTransferReportModal v-model="showTransfer" title="回報匯款" amount-label="應付總額" :amount="order!.total"
                @submit="(payload, done) => runAction({ action: OrderAction.回報匯款, ...payload }, done)" />
            <ShopOrderTransferReportModal v-model="showExtraTransfer" title="回報補匯運費" amount-label="追加運費" :amount="order!.extraShippingFee"
                @submit="(payload, done) => runAction({ action: OrderAction.回報補匯, ...payload }, done)" />
            <ConfirmModal v-model="confirmOpen" :title="confirmText.title" :description="confirmText.description" :confirm-label="confirmText.label"
                :danger="confirmAction === OrderAction.買家取消" :loading="acting" @confirm="runConfirm" />
        </template>
    </main>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { OrderAction, OrderStatus, type OrderActionRequest, type OrderDetailResponse } from "~/types/order"
import { KIT_NO_REFUND_NOTICE } from "~/utils/kitShop"
import { describeOrderPokePrizes, getOrderPokeAmount } from "~/utils/pokeGame"

// 買家的訂單明細（限下單者本人）：待匯款時顯示收款帳號、賣貨便待付款時顯示賣場連結，可回報匯款、取消待付款訂單、確認收貨
const orderNo = String(useRoute().params.orderNo)
const { getOrder, runBuyerOrderAction } = useOrderAPI()

const detail = ref<OrderDetailResponse | null>(null)
const loading = ref(true)
const order = computed(() => detail.value?.order)
const pokePrizeTitle = computed(() => order.value ? describeOrderPokePrizes(order.value.status) : '')
const digital = computed(() => !!order.value && isDigitalOrder(order.value))
const actions = computed(() => order.value ? getAvailableOrderActions(order.value, 'buyer') : [])

onMounted(async () => {
    detail.value = isValidOrderNo(orderNo) ? await getOrder(orderNo) : null
    loading.value = false
})

const showTransfer = ref(false)
const showExtraTransfer = ref(false)
const confirmAction = ref<OrderAction | null>(null)
const confirmOpen = computed({
    get: () => confirmAction.value !== null,
    set: (open) => { if (!open) confirmAction.value = null },
})
//附上洞洞樂獎品的訂單：取消前明講獎品會作廢，避免買家以為會退回
const attachedPrizeCount = computed(() => detail.value?.pokePrizes.length ?? 0)
const confirmText = computed(() => confirmAction.value === OrderAction.買家取消
    ? { title: '取消訂單', description: `取消後保留的${digital.value ? '套件' : '商品'}會釋出給其他買家${attachedPrizeCount.value ? `，這筆附上的 ${attachedPrizeCount.value} 個洞洞樂獎品也會作廢、不會退回` : ''}，確定要取消嗎？若已經匯款，請改為聯絡賣家處理。`, label: '取消訂單' }
    : { title: '確認收貨', description: '確認已收到商品後，訂單會標記為完成。', label: '確認收貨' })

const acting = ref(false)
async function runAction(payload: OrderActionRequest, done?: (ok: boolean) => void) {
    acting.value = true
    const result = await runBuyerOrderAction(orderNo, payload)
    acting.value = false
    if (result) detail.value = result
    done?.(!!result)
    return !!result
}
async function runConfirm() {
    if (!confirmAction.value) return
    if (await runAction({ action: confirmAction.value })) confirmAction.value = null
}

usePageSeo(() => ({ title: '訂單明細' }))
</script>
