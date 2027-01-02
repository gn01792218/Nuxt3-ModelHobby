<template>
    <PanelCard tag="article" class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
                <span class="font-bold text-steel-50">{{ order.orderNo }}</span>
                <ShopOrderStatusBadge :status="order.status" />
                <ShopOrderDigitalBadge v-if="digital" />
                <UBadge v-if="hasAttachedPokePrize" color="primary" variant="subtle" label="附洞洞樂獎品" />
                <UBadge v-if="!order.extraFeePaid" color="ochre" variant="subtle" :label="order.extraTransferLast5 ? '補匯已回報' : '待補運費'" />
                <!-- 賣貨便逾期不自動取消：提醒站長到賣貨便核對，沒付款再手動取消 -->
                <UBadge v-if="isMyshipShipping(order.shippingMethod) && order.myshipUrl && isPaymentOverdue(order)" color="ochre" variant="subtle" label="付款已逾期，請到賣貨便核對" />
            </div>
            <span class="text-xs text-steel-300">{{ formatOrderTime(order.createdAt) }}</span>
        </div>

        <ShopOrderItemList :items="order.items">
            <template #item-extra="{ item }">
                <p v-if="item.alsoOnShopee" class="text-xs text-acent-300">同時掛蝦皮</p>
            </template>
        </ShopOrderItemList>
        <ShopOrderAmountSummary :items-total="order.itemsTotal" :add-on-saving="getOrderAddOnSaving(order.items)" :shipping-fee="order.shippingFee" :shipping-method="order.shippingMethod"
            :discount="order.discount" :coupon-title="order.couponTitle" :credit-used="order.creditUsed" :poke-buy-count="order.pokeBuyCount" :poke-buy-amount="order.pokeBuyAmount" :extra-shipping-fee="order.extraShippingFee" :extra-fee-note="order.extraFeeNote" :total="order.total" />

        <PokeOrderPrizeList :prizes="order.pokePrizes" :title="describeOrderPokePrizes(order.status, true)" />

        <div class="space-y-2 rounded-xl bg-steel-950/40 p-3">
            <div class="flex items-center justify-between">
                <p class="text-sm font-bold text-steel-100">{{ digital ? '取得方式' : '收件與取貨' }}</p>
                <UButton v-if="!digital" size="2xs" color="gray" variant="link" :padded="false" class="text-steel-300 hover:text-steel-100 dark:text-steel-300 dark:hover:text-steel-100" :label="showFull ? '隱藏個資' : '顯示完整'" @click="showFull = !showFull" />
            </div>
            <ShopOrderDeliveryInfo :order="order" :masked="!showFull" />
            <dl v-if="hasExtraInfo" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InfoItem v-if="order.status === OrderStatus.待付款" :label="isMyshipShipping(order.shippingMethod) && !order.myshipUrl ? '開賣場期限（逾時自動取消）' : '付款期限'" :value="formatOrderTime(order.expiresAt)" />
                <InfoItem v-if="order.transferLast5" label="匯款回報" :value="`末五碼 ${order.transferLast5}・${formatOrderTime(order.transferAt)}`" />
                <InfoItem v-if="order.extraTransferLast5" label="補匯回報" :value="`末五碼 ${order.extraTransferLast5}・${formatOrderTime(order.extraTransferAt)}`" />
                <InfoItem v-if="order.cancelReason" label="取消原因" :value="order.cancelReason" />
                <InfoItem v-if="order.adminNote" label="站長備註" :value="order.adminNote" class="sm:col-span-full" />
            </dl>
        </div>

        <div class="flex flex-wrap gap-2">
            <UButton v-for="action in mainActions" :key="action" size="sm" :color="isDanger(action) ? 'red' : 'primary'" :variant="isDanger(action) ? 'soft' : 'solid'"
                :label="getOwnerActionLabel(order, action)" @click="emit('action', action)" />
            <UButton size="sm" color="gray" variant="ghost" class="text-steel-200 hover:bg-steel-700/50 hover:text-steel-50 dark:text-steel-200 dark:hover:bg-steel-700/50" icon="i-heroicons-pencil-square" label="備註" @click="emit('action', OrderAction.站長備註)" />
        </div>
    </PanelCard>
</template>

<script setup lang="ts">
import { OrderAction, OrderStatus, type AdminOrder } from "~/types/order"
import { describeOrderPokePrizes, isOrderPokePrizeToShip } from "~/utils/pokeGame"

// 站長訂單管理的訂單卡片：個資預設遮罩，可切換顯示完整；按鈕依目前狀態列出可執行的動作
const props = defineProps<{ order: AdminOrder }>()
const emit = defineEmits<{ action: [action: OrderAction] }>()

const showFull = ref(false)
const digital = computed(() => isDigitalOrder(props.order))
//還沒寄出的洞洞樂獎品：標題旁提醒出貨時一起包
const hasAttachedPokePrize = computed(() => props.order.pokePrizes.length > 0 && isOrderPokePrizeToShip(props.order.status))
const hasExtraInfo = computed(() => props.order.status === OrderStatus.待付款 || !!(props.order.transferLast5 || props.order.extraTransferLast5 || props.order.cancelReason || props.order.adminNote))
const mainActions = computed(() => getAvailableOrderActions(props.order, 'owner').filter(action => action !== OrderAction.站長備註))
function isDanger(action: OrderAction) {
    return action === OrderAction.站長取消 || action === OrderAction.退款
}
</script>
