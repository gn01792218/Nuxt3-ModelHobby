<template>
    <main>
        <SectionTitle title="優惠券管理" icon="i-heroicons-ticket" />
        <p class="mb-3 text-sm text-steel-300">每筆訂單限用一張，買家在結帳頁可改選或不使用；送出訂單就算使用，取消或退款都不退還。已有訂單用過的優惠券不能刪除，只能停用。</p>
        <div class="mb-3 flex flex-wrap items-center gap-2">
            <UButton icon="i-heroicons-plus" label="新增優惠券" color="primary" @click="openEditor(null)" />
        </div>
        <div v-if="coupons === null" class="py-16 text-center text-steel-300">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</div>
        <CountTabs v-else v-model="tabIndex" :items="tabItems">
            <template #item>
                <div v-if="!visibleCoupons.length" class="py-12 text-center text-steel-300">沒有優惠券</div>
                <div v-else class="mt-2 grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <PanelCard v-for="coupon in visibleCoupons" :key="coupon.id" class="space-y-3">
                        <div class="flex items-start justify-between gap-3">
                            <div class="min-w-0">
                                <TruncateText :text="coupon.name" class="font-bold text-steel-50" />
                                <TruncateText :text="`買家看到：${coupon.title}`" class="text-xs text-steel-300" />
                            </div>
                            <UBadge :color="getAdminCouponStatus(coupon).active ? 'green' : 'gray'" variant="subtle" :label="getAdminCouponStatus(coupon).label" class="shrink-0" />
                        </div>
                        <dl class="grid grid-cols-2 gap-2 text-sm">
                            <InfoItem label="發放方式" :value="getCouponDistributionLabel(coupon.distribution)" />
                            <InfoItem v-if="coupon.code" label="優惠碼" :value="coupon.code" />
                            <InfoItem label="折扣" :value="describeCouponRule(coupon)" />
                            <InfoItem label="期間" :value="formatPeriod(coupon)" />
                            <InfoItem label="已使用" :value="`${coupon.usedCount}${coupon.totalLimit ? ` / ${coupon.totalLimit}` : ''} 次`" />
                            <InfoItem v-if="coupon.distribution === CouponDistribution.會員專屬" label="已發放" :value="`${coupon.grantCount} 位`" />
                        </dl>
                        <ul v-if="describeCouponConditions(coupon).length" class="flex flex-wrap gap-1">
                            <li v-for="condition in describeCouponConditions(coupon)" :key="condition" class="rounded bg-steel-800 px-2 py-0.5 text-xs text-steel-200">{{ condition }}</li>
                        </ul>
                        <div class="flex flex-wrap gap-2">
                            <UButton size="sm" color="gray" icon="i-heroicons-pencil-square" label="編輯" @click="openEditor(coupon)" />
                            <UButton size="sm" color="gray" icon="i-heroicons-list-bullet" :label="coupon.distribution === CouponDistribution.會員專屬 ? '發放與紀錄' : '使用紀錄'" @click="detailTarget = coupon" />
                            <UButton v-if="!coupon.usedCount" size="sm" color="gray" variant="ghost" icon="i-heroicons-trash" label="刪除" @click="deleteTarget = coupon" />
                        </div>
                    </PanelCard>
                </div>
            </template>
        </CountTabs>

        <CouponEditModal v-model="showEditor" :source="editing" @saved="onSaved" />
        <CouponDetailModal v-if="detailTarget" :model-value="!!detailTarget" :coupon="detailTarget" @update:model-value="(open) => { if (!open) detailTarget = null }" @changed="onDetailChanged" />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除優惠券"
            :description="`確定要刪除「${deleteTarget?.name ?? ''}」？已發放的會員也會一併收回。`"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="(open) => { if (!open) deleteTarget = null }"
            @confirm="remove"
        />
    </main>
</template>

<script setup lang="ts">
import useCouponAPI from "~/composables/api/useCouponAPI"
import { CouponDistribution, type AdminCoupon, type AdminCouponDetail } from "~/types/coupon"
import { describeCouponConditions, describeCouponRule, fromCouponPeriod, getAdminCouponStatus, getCouponDistributionLabel } from "~/utils/coupon"
import { tabQueryField } from "~/utils/queryState"
import { replaceItemById } from "~/utils/replaceItemById"

// 站長優惠券管理：新增、編輯、停用、刪除（未使用過才能刪），會員專屬券在「發放與紀錄」發給會員
const { getAdminCoupons, deleteCoupon } = useCouponAPI()
const { formatDateYYYYMMDD } = useDate()
const { sendToast } = useMyToast()

const coupons = ref<AdminCoupon[] | null>(null)
const loadFailed = ref(false)
onMounted(async () => {
    const result = await getAdminCoupons()
    loadFailed.value = !result
    coupons.value = result
})

const TABS: { label: string, match: (coupon: AdminCoupon) => boolean }[] = [
    { label: '進行中', match: coupon => getAdminCouponStatus(coupon).active },
    { label: '未生效／已結束', match: coupon => !getAdminCouponStatus(coupon).active },
    { label: '全部', match: () => true },
]
const tabIndex = ref(0)
useQuerySync({ tab: tabQueryField(tabIndex, TABS.map(tab => tab.label)) })
const tabItems = computed(() => TABS.map(tab => ({ label: tab.label, count: coupons.value ? coupons.value.filter(tab.match).length : null })))
const visibleCoupons = computed(() => (coupons.value ?? []).filter(TABS[tabIndex.value]?.match ?? (() => true)))

function formatPeriod(coupon: AdminCoupon) {
    const { startDate, endDate } = fromCouponPeriod(coupon.startsAt, coupon.endsAt)
    if (!startDate && !endDate) return '不限'
    return `${startDate ? formatDateYYYYMMDD(startDate) : '即日起'} ～ ${endDate ? formatDateYYYYMMDD(endDate) : '不限'}`
}

const showEditor = ref(false)
const editing = ref<AdminCoupon | null>(null)
function openEditor(coupon: AdminCoupon | null) {
    editing.value = coupon
    showEditor.value = true
}
function onSaved(saved: AdminCoupon) {
    if (!coupons.value) return
    if (coupons.value.some(coupon => coupon.id === saved.id)) replaceItemById(coupons.value, saved)
    else coupons.value.unshift(saved)
}

const detailTarget = ref<AdminCoupon | null>(null)
function onDetailChanged(detail: AdminCouponDetail) {
    if (!detailTarget.value || !coupons.value) return
    const updated = { ...detailTarget.value, grantCount: detail.grants.length }
    replaceItemById(coupons.value, updated)
    detailTarget.value = updated
}

const deleteTarget = ref<AdminCoupon | null>(null)
const deleting = ref(false)
async function remove() {
    if (!deleteTarget.value) return
    deleting.value = true
    const result = await deleteCoupon(deleteTarget.value.id)
    deleting.value = false
    deleteTarget.value = null
    if (!result) return
    coupons.value = result
    sendToast({ title: '已刪除優惠券', color: 'green', icon: 'i-heroicons-information-circle' })
}

usePageSeo(() => ({ title: '優惠券管理' }))
</script>
