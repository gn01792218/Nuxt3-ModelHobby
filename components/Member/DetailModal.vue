<template>
    <UModal v-model="isOpen" :ui="{ width: 'w-full sm:max-w-2xl' }" aria-label="會員詳細資料">
        <ModalLayout :title="title" :subtitle="member?.email" icon="i-heroicons-user" @close="isOpen = false">
            <p v-if="!detail" class="py-12 text-center text-steel-600 dark:text-steel-300" role="status">{{ loadFailed ? '讀取失敗，請關閉後再試一次' : '讀取中…' }}</p>
            <template v-else>
                <dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div v-for="item in infoItems" :key="item.label">
                        <dt class="text-xs text-steel-600 dark:text-steel-300">{{ item.label }}</dt>
                        <dd class="mt-0.5 break-words tabular-nums">{{ item.value }}</dd>
                    </div>
                </dl>
                <section>
                    <h3 class="mb-1 font-bold">簡介</h3>
                    <p v-if="detail.bio" class="whitespace-pre-line break-words text-sm">{{ detail.bio }}</p>
                    <p v-else class="text-sm text-steel-600 dark:text-steel-300">沒有填寫</p>
                </section>

                <section>
                    <div class="mb-1 flex items-center gap-2">
                        <h3 class="font-bold">訂單（{{ detail.orders.length }}）</h3>
                        <NuxtLink v-if="detail.orders.length" :to="memberOrdersLink(detail.userId)" class="ml-auto text-sm text-main-700 underline underline-offset-2 dark:text-main-300">在訂單管理查看</NuxtLink>
                    </div>
                    <p v-if="!detail.orders.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有下過單</p>
                    <ul v-else class="divide-y divide-steel-200 text-sm dark:divide-steel-800">
                        <li v-for="order in shownOrders" :key="order.orderNo" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                            <NuxtLink :to="orderLink(order.orderNo)" class="font-mono text-main-700 underline underline-offset-2 dark:text-main-300">{{ order.orderNo }}</NuxtLink>
                            <ShopOrderStatusBadge :status="order.status" />
                            <span class="text-steel-600 dark:text-steel-300">{{ formatOrderTime(order.createdAt) }}</span>
                            <span class="ml-auto font-bold tabular-nums">{{ formatNtd(order.total) }}</span>
                        </li>
                    </ul>
                    <LoadMoreTrigger :has-more="hasMoreOrders" label="顯示更多訂單" @load="loadMoreOrders" />
                </section>

                <section>
                    <div class="mb-1 flex items-center gap-2">
                        <h3 class="font-bold">會員專屬券（{{ detail.coupons.length }}）</h3>
                        <UButton class="ml-auto" size="xs" color="primary" variant="soft" icon="i-heroicons-gift" label="發優惠券" :disabled="!detail.emailVerified" @click="emit('grant', detail)" />
                    </div>
                    <p v-if="!detail.emailVerified" class="mb-1 text-xs text-steel-600 dark:text-steel-300">這個帳號的 Email 還沒驗證，不能發券（通知信可能寄到不屬於本人的信箱）。</p>
                    <p v-if="!detail.coupons.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有發過專屬券</p>
                    <ul v-else class="divide-y divide-steel-200 text-sm dark:divide-steel-800">
                        <li v-for="coupon in detail.coupons" :key="coupon.couponId" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                            <span class="font-medium">{{ coupon.title }}</span>
                            <span class="text-xs text-steel-600 dark:text-steel-300">{{ coupon.name }}</span>
                            <span class="ml-auto text-steel-600 dark:text-steel-300">{{ formatMemberDate(coupon.grantedAt) }} 發放・已用 {{ coupon.usedCount }} 次</span>
                        </li>
                    </ul>
                </section>

                <section>
                    <h3 class="mb-1 font-bold">模幣（餘額 <CoinAmount :amount="detail.coins.balance" />）</h3>
                    <CoinAdjustForm :user-id="detail.userId" :balance="detail.coins.balance" class="mb-2" @adjusted="summary => { if (detail) detail.coins = summary }" />
                    <CoinLogList v-if="detail.coins.logs.length" :logs="detail.coins.logs" adaptive :order-link="getAdminOrderPath" />
                </section>

                <section v-if="detail.redemptions.length">
                    <h3 class="mb-1 font-bold">用券紀錄（{{ detail.redemptions.length }}）</h3>
                    <ul class="divide-y divide-steel-200 text-sm dark:divide-steel-800">
                        <li v-for="redemption in detail.redemptions" :key="redemption.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                            <span class="font-medium">{{ redemption.couponTitle }}</span>
                            <NuxtLink v-if="redemption.orderNo" :to="orderLink(redemption.orderNo)" class="font-mono text-main-700 underline underline-offset-2 dark:text-main-300">{{ redemption.orderNo }}</NuxtLink>
                            <span v-if="redemption.orderNo" class="ml-auto tabular-nums">折 {{ formatNtd(redemption.discount) }}</span>
                            <span v-else class="ml-auto text-steel-600 dark:text-steel-300">領取模幣</span>
                        </li>
                    </ul>
                </section>

                <section>
                    <h3 class="mb-2 font-bold">收藏的作品（{{ detail.favorites.length }}）</h3>
                    <p v-if="!detail.favorites.length" class="text-sm text-steel-600 dark:text-steel-300">還沒有收藏作品</p>
                    <ul v-else class="grid grid-cols-3 gap-2 sm:grid-cols-5">
                        <li v-for="model in shownFavorites" :key="model.id">
                            <MyModelMiniCard :model="(model as unknown as Model)" sizes="(min-width: 640px) 120px 30vw" />
                        </li>
                    </ul>
                    <LoadMoreTrigger :has-more="hasMoreFavorites" label="顯示更多收藏" @load="loadMoreFavorites" />
                </section>
            </template>
            <template #footer>
                <UButton color="gray" label="關閉" @click="isOpen = false" />
            </template>
        </ModalLayout>
    </UModal>
</template>

<script setup lang="ts">
import useMemberAPI from '~/composables/api/useMemberAPI'
import type { AdminMember, AdminMemberDetail } from '~/types/member'
import type { Model } from '~/types/model'
import { formatNtd } from '~/utils/coupon'
import { formatMemberDate, getMemberDisplayName } from '~/utils/member'
import { formatOrderTime, getAdminOrderPath } from '~/utils/order'

// 站長看單一會員：基本資料、簡介、全部訂單（連到訂單管理）、專屬券、用券紀錄、收藏的作品
const props = defineProps<{ member: AdminMember | null }>()
const emit = defineEmits<{ grant: [member: AdminMember] }>()
const isOpen = defineModel<boolean>({ default: false })

const { getAdminMemberDetail } = useMemberAPI()
const detail = ref<AdminMemberDetail | null>(null)
const loadFailed = ref(false)

//訂單與收藏可能很多，分批顯示；換會員時回到第一批
const memberOrders = computed(() => detail.value?.orders ?? [])
const memberFavorites = computed(() => detail.value?.favorites ?? [])
const memberKey = computed(() => detail.value?.userId)
const { visibleItems: shownOrders, hasMore: hasMoreOrders, loadMore: loadMoreOrders } = useIncrementalList(memberOrders, {
    stateKey: 'member-detail-orders-count',
    pageSize: 10,
    resetOn: [memberKey],
})
const { visibleItems: shownFavorites, hasMore: hasMoreFavorites, loadMore: loadMoreFavorites } = useIncrementalList(memberFavorites, {
    stateKey: 'member-detail-favorites-count',
    pageSize: 10,
    resetOn: [memberKey],
})

const title = computed(() => props.member ? getMemberDisplayName(props.member.nickname, props.member.accountName, '（未設定名稱）') : '會員')
const infoItems = computed(() => {
    const member = detail.value
    if (!member) return []
    return [
        { label: '暱稱', value: member.nickname || '–' },
        { label: '登入帳號名稱', value: member.accountName || '–' },
        { label: 'Email', value: member.emailVerified ? '已驗證' : '未驗證' },
        { label: '加入', value: formatMemberDate(member.createdAt) },
        { label: '最後登入', value: formatMemberDate(member.lastSignInAt) },
        { label: '成交訂單', value: `${member.paidOrderCount} 筆` },
        { label: '成交金額', value: formatNtd(member.paidTotal) },
    ]
})

//訂單管理用「全部」分頁＋訂單編號搜尋找到這筆
const orderLink = (orderNo: string) => ({ path: '/User/MyModel/Orders', query: { tab: '全部', q: orderNo } })
//訂單管理只列這位會員的訂單（可在那裡依處理進度分頁、直接處理）
const memberOrdersLink = (userId: string) => ({ path: '/User/MyModel/Orders', query: { tab: '全部', member: userId } })

//每次打開都重抓，看到的是最新的訂單與發券狀態；只採用最後一次請求的結果
let requestId = 0
watch([isOpen, () => props.member?.userId], async ([open, userId]) => {
    if (!open || !userId) return
    const current = ++requestId
    detail.value = null
    loadFailed.value = false
    const result = await getAdminMemberDetail(userId)
    if (current !== requestId) return
    detail.value = result
    loadFailed.value = !result
}, { immediate: true })
</script>
