<template>
    <main class="mx-auto max-w-3xl">
        <SectionTitle title="我的訂單" icon="i-heroicons-receipt-percent" />
        <div v-if="orders === null" class="py-16 text-center text-steel-300">載入中…</div>
        <div v-else-if="!orders.length" class="py-16 text-center text-steel-300">
            <p class="mb-4">還沒有訂單。</p>
            <UButton to="/shop" color="primary" label="去逛逛商品" />
        </div>
        <ul v-else class="mt-4 space-y-3">
            <li v-for="order in shownOrders" :key="order.id">
                <NuxtLink :to="`/shop/order/${order.orderNo}`" class="block rounded-2xl bg-steel-900/60 p-4 ring-1 ring-steel-500/30 transition-colors hover:bg-steel-800/60">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="flex items-center gap-2 font-bold text-steel-50">{{ order.orderNo }}<ShopOrderDigitalBadge v-if="isDigitalOrder(order)" /></span>
                        <ShopOrderStatusBadge :status="order.status" />
                    </div>
                    <TruncateText class="mt-1 text-sm text-steel-200" :text="order.items.map(item => `${item.title} × ${item.quantity}`).join('、')" />
                    <div class="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-steel-300">
                        <span>{{ formatOrderTime(order.createdAt) }}・{{ getShippingMethodLabel(order.shippingMethod) }}</span>
                        <span class="text-sm font-bold text-steel-50">NT$ {{ order.total.toLocaleString('en-US') }}</span>
                    </div>
                    <p v-if="needsBuyerAction(order)" class="mt-2 text-xs font-bold text-acent-300">{{ getBuyerOrderHint(order) }}</p>
                </NuxtLink>
            </li>
        </ul>
        <LoadMoreTrigger v-if="orders?.length" :has-more="hasMoreOrders" label="載入更多訂單" @load="loadMoreOrders" />
    </main>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { OrderAction, OrderStatus, type Order } from "~/types/order"

// 我的訂單（限登入）：本人的訂單列表，點進去看明細與匯款資訊
const { getMyOrders } = useOrderAPI()
const orders = ref<Order[] | null>(null)
//訂單多時分批顯示
const { visibleItems: shownOrders, hasMore: hasMoreOrders, loadMore: loadMoreOrders } = useIncrementalList(computed(() => orders.value ?? []), { stateKey: 'my-orders-visible-count' })
onMounted(async () => {
    orders.value = (await getMyOrders()) ?? []
})

// 需要買家動作的訂單（匯款、補匯、確認收貨、到賣貨便付款）醒目提示
function needsBuyerAction(order: Order) {
    if (order.status === OrderStatus.待付款 && isMyshipShipping(order.shippingMethod)) return !!order.myshipUrl
    return getAvailableOrderActions(order, 'buyer').some(action => action !== OrderAction.買家取消)
}

usePageSeo(() => ({ title: '我的訂單' }))
</script>
