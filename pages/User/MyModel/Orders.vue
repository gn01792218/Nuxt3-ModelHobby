<template>
    <main>
        <SectionTitle title="訂單管理" icon="i-heroicons-clipboard-document-list" />
        <p class="mb-3 text-sm text-steel-300">買家匯款後到這裡確認入帳，確認後商品對應的購買紀錄會改成已賣出；收款帳號在賣場管理的「賣場設定」設定。</p>
        <ShopVacationAdminAlert class="mb-3" />
        <UInput v-model="keyword" class="mb-3 max-w-sm" icon="i-heroicons-magnifying-glass" placeholder="搜尋訂單編號、收件人、手機" :maxlength="QUERY_TEXT_MAX_LENGTH" />
        <!-- 從會員管理點進來時只列這位會員的訂單，可隨時清除 -->
        <div v-if="memberId" class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-main-900 px-3 py-1 ring-1 ring-main-500/60">
                <UIcon name="i-heroicons-user" class="h-4 w-4 shrink-0" aria-hidden="true" />
                <TruncateText :text="`只看會員：${memberEmail || '這位會員'}`" :touch-lines="1" />
            </span>
            <UButton size="xs" color="gray" variant="ghost" icon="i-heroicons-x-mark" label="看全部會員" @click="memberId = ''" />
            <NuxtLink to="/User/MyModel/Members" class="text-main-300 underline underline-offset-2">回會員管理</NuxtLink>
        </div>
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
import { isUuid } from "~/utils/uuid"

// 站長訂單管理：依處理進度分頁，關鍵字可搜尋訂單編號、收件人、手機（站長通知信的連結會帶全部分頁與 ?q=訂單編號）
const { getAdminOrders } = useOrderAPI()
const orders = ref<AdminOrder[] | null>(null)
onMounted(async () => {
    orders.value = (await getAdminOrders()) ?? []
})

// 待處理：等站長確認入帳、出貨、面交、確認補匯，或賣貨便訂單待付款（開賣場、到賣貨便核對付款）
const isTodo = (order: AdminOrder) => isOwnerTodoOrder(order)
const TABS: { label: string, match: (order: AdminOrder) => boolean }[] = [
    { label: '待處理', match: isTodo },
    { label: '待付款', match: order => order.status === OrderStatus.待付款 },
    { label: '已出貨', match: order => order.status === OrderStatus.已出貨 || order.status === OrderStatus.已到店 },
    { label: '已完成', match: order => order.status === OrderStatus.已完成 },
    { label: '取消／退款', match: order => order.status === OrderStatus.已取消 || order.status === OrderStatus.已退款 },
    { label: '全部', match: () => true },
]
const tabIndex = ref(0)
const keyword = ref('')
//只看某位會員的訂單（會員管理的連結帶 ?member=會員 id），網址值不是 UUID 就忽略
const memberId = ref('')
useQuerySync({
    tab: tabQueryField(tabIndex, TABS.map(tab => tab.label)),
    q: { state: keyword, defaultValue: '', fromQuery: raw => readQueryText(raw), toQuery: value => value.trim() || undefined },
    member: { state: memberId, defaultValue: '', fromQuery: (raw) => { const value = readQueryText(raw); return isUuid(value) ? value : undefined }, toQuery: value => value || undefined },
})
//篩選標籤顯示的 Email：訂單 API 依下單時間新到舊排序，第一筆符合的就是這位會員最近一筆訂單的下單帳號 Email
const memberEmail = computed(() => (orders.value ?? []).find(order => order.userId === memberId.value)?.receiverEmail ?? '')

const filtered = computed(() => {
    const text = keyword.value.trim().toLowerCase()
    const list = memberId.value ? (orders.value ?? []).filter(order => order.userId === memberId.value) : (orders.value ?? [])
    if (!text) return list
    return list.filter(order => [order.orderNo, order.receiverName, order.receiverPhone].some(value => value.toLowerCase().includes(text)))
})
const tabItems = computed(() => TABS.map(tab => ({ label: tab.label, count: orders.value ? filtered.value.filter(tab.match).length : null })))
const visibleOrders = computed(() => filtered.value.filter(TABS[tabIndex.value]?.match ?? (() => true)))
//訂單多時分批顯示，換分頁或搜尋時回到第一批
const { visibleItems: shownOrders, hasMore: hasMoreOrders, loadMore: loadMoreOrders } = useIncrementalList(visibleOrders, {
    stateKey: 'admin-orders-visible-count',
    resetOn: [tabIndex, keyword, memberId],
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
