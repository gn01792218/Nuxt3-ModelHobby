<template>
    <main>
        <SectionTitle title="訂單管理" icon="i-heroicons-clipboard-document-list" />
        <p class="mb-3 text-sm text-steel-300">買家匯款後到這裡確認入帳，確認後商品對應的購買紀錄會改成已賣出；收款帳號在上架管理的「上架基礎設置」設定。</p>
        <UInput v-model="keyword" class="mb-3 max-w-sm" icon="i-heroicons-magnifying-glass" placeholder="搜尋訂單編號、收件人、手機" :maxlength="QUERY_TEXT_MAX_LENGTH" />
        <div v-if="orders === null" class="py-16 text-center text-steel-300">載入中…</div>
        <CountTabs v-else v-model="tabIndex" :items="tabItems">
            <template #item>
                <div v-if="!visibleOrders.length" class="py-12 text-center text-steel-300">沒有訂單</div>
                <div v-else class="mt-2 grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <ShopOrderAdminCard v-for="order in shownOrders" :key="order.id" :order="order" @action="action => openAction(order, action)" />
                </div>
                <LoadMoreTrigger :has-more="hasMoreOrders" label="載入更多訂單" @load="loadMoreOrders" />
            </template>
        </CountTabs>
        <ShopOrderAdminActionModal v-if="actionOrder" v-model="showAction" :order="actionOrder" :action="currentAction" @done="onDone" />
    </main>
</template>

<script setup lang="ts">
import useOrderAPI from "~/composables/api/useOrderAPI"
import { OrderStatus, type AdminOrder, type OrderAction } from "~/types/order"
import { QUERY_TEXT_MAX_LENGTH, readQueryText, tabQueryField } from "~/utils/queryState"
import { replaceItemById } from "~/utils/replaceItemById"

// 站長訂單管理：依處理進度分頁，關鍵字可搜尋訂單編號、收件人、手機（站長通知信的連結會帶全部分頁與 ?q=訂單編號）
const { getAdminOrders } = useOrderAPI()
const orders = ref<AdminOrder[] | null>(null)
onMounted(async () => {
    orders.value = (await getAdminOrders()) ?? []
})

// 待處理：等站長確認入帳、出貨、面交，或買家已回報補匯
const isTodo = (order: AdminOrder) =>
    [OrderStatus.待確認入帳, OrderStatus.待出貨, OrderStatus.待面交].includes(order.status) || (!order.extraFeePaid && !!order.extraTransferLast5)
const TABS: { label: string, match: (order: AdminOrder) => boolean }[] = [
    { label: '待處理', match: isTodo },
    { label: '待付款', match: order => order.status === OrderStatus.待付款 },
    { label: '已出貨', match: order => order.status === OrderStatus.已出貨 },
    { label: '已完成', match: order => order.status === OrderStatus.已完成 },
    { label: '取消／退款', match: order => order.status === OrderStatus.已取消 || order.status === OrderStatus.已退款 },
    { label: '全部', match: () => true },
]
const tabIndex = ref(0)
const keyword = ref('')
useQuerySync({
    tab: tabQueryField(tabIndex, TABS.map(tab => tab.label)),
    q: { state: keyword, defaultValue: '', fromQuery: raw => readQueryText(raw), toQuery: value => value.trim() || undefined },
})

const filtered = computed(() => {
    const text = keyword.value.trim().toLowerCase()
    const list = orders.value ?? []
    if (!text) return list
    return list.filter(order => [order.orderNo, order.receiverName, order.receiverPhone].some(value => value.toLowerCase().includes(text)))
})
const tabItems = computed(() => TABS.map(tab => ({ label: tab.label, count: orders.value ? filtered.value.filter(tab.match).length : null })))
const visibleOrders = computed(() => filtered.value.filter(TABS[tabIndex.value]?.match ?? (() => true)))
//訂單多時分批顯示，換分頁或搜尋時回到第一批
const { visibleItems: shownOrders, hasMore: hasMoreOrders, loadMore: loadMoreOrders } = useIncrementalList(visibleOrders, {
    stateKey: 'admin-orders-visible-count',
    resetOn: [tabIndex, keyword],
})

const actionOrder = ref<AdminOrder | null>(null)
const currentAction = ref<OrderAction | null>(null)
const showAction = ref(false)
function openAction(order: AdminOrder, action: OrderAction) {
    actionOrder.value = order
    currentAction.value = action
    showAction.value = true
}
function onDone(updated: AdminOrder) {
    if (orders.value) replaceItemById(orders.value, updated)
    actionOrder.value = updated
}

usePageSeo(() => ({ title: '訂單管理' }))
</script>
