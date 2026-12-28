<template>
    <main>
        <SectionTitle title="加購活動" icon="i-heroicons-gift" />
        <p class="mb-3 text-sm text-steel-300">買家購物車裡有活動商品時，加購品自動以加購價計算；加購價要低於商品售價，可與優惠券並用。已有訂單用過的活動不能刪除，只能停用。</p>
        <div class="mb-3 flex flex-wrap items-center gap-2">
            <UButton icon="i-heroicons-plus" label="新增加購活動" color="primary" @click="openEditor(null)" />
            <ShopAddOnRulesButton />
        </div>
        <div v-if="promotions === null" class="py-16 text-center text-steel-300">{{ loadFailed ? '載入失敗，請重新整理' : '載入中…' }}</div>
        <CountTabs v-else v-model="tabIndex" :items="tabItems">
            <template #item>
                <div v-if="!visiblePromotions.length" class="py-12 text-center text-steel-300">沒有加購活動</div>
                <div v-else class="mt-2 grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <PanelCard v-for="promotion in visiblePromotions" :key="promotion.id" class="space-y-3">
                        <div class="flex items-start justify-between gap-3">
                            <div class="min-w-0">
                                <TruncateText :text="promotion.name" class="font-bold text-steel-50" />
                                <TruncateText :text="`買家看到：${promotion.title}`" class="text-xs text-steel-300" />
                            </div>
                            <UBadge :color="getAdminAddOnStatus(promotion).active ? 'green' : 'gray'" variant="subtle" :label="getAdminAddOnStatus(promotion).label" class="shrink-0" />
                        </div>
                        <dl class="grid grid-cols-2 gap-2 text-sm">
                            <InfoItem label="期間" :value="formatPeriod(promotion)" />
                            <InfoItem label="活動商品" :value="`${promotion.mainListingIds.length} 個${promotion.minMainAmount ? `，滿 NT$ ${promotion.minMainAmount.toLocaleString('en-US')}` : ''}`" />
                            <InfoItem label="加購品" :value="`${promotion.items.length} 個`" />
                            <InfoItem label="已用於" :value="`${promotion.usedCount} 筆訂單`" />
                        </dl>
                        <ul class="flex flex-wrap gap-1">
                            <li v-for="item in promotion.items" :key="item.listingId" class="rounded bg-steel-800 px-2 py-0.5 text-xs text-steel-200">
                                #{{ item.listingId }} 加購價 NT$ {{ item.price.toLocaleString('en-US') }}，每件限 {{ item.limitPerMain }}
                            </li>
                        </ul>
                        <div class="flex flex-wrap gap-2">
                            <UButton size="sm" color="gray" icon="i-heroicons-pencil-square" label="編輯" @click="openEditor(promotion)" />
                            <UButton v-if="!promotion.usedCount" size="sm" color="gray" variant="ghost" icon="i-heroicons-trash" label="刪除" @click="deleteTarget = promotion" />
                        </div>
                    </PanelCard>
                </div>
            </template>
        </CountTabs>

        <AddOnEditModal v-model="showEditor" :source="editing" @saved="onSaved" />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除加購活動"
            :description="`確定要刪除「${deleteTarget?.name ?? ''}」？`"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="(open) => { if (!open) deleteTarget = null }"
            @confirm="remove"
        />
    </main>
</template>

<script setup lang="ts">
import useAddOnAPI from "~/composables/api/useAddOnAPI"
import type { AdminAddOnPromotion } from "~/types/addOn"
import { getAdminAddOnStatus } from "~/utils/addOn"
import { formatPeriodText } from "~/utils/coupon"
import { tabQueryField } from "~/utils/queryState"
import { replaceItemById } from "~/utils/replaceItemById"

// 站長加購活動管理：新增、編輯、停用、刪除（沒有訂單用過才能刪）
const { getAdminAddOns, deleteAddOn } = useAddOnAPI()
const { formatDateYYYYMMDD } = useDate()
const { sendToast } = useMyToast()

const promotions = ref<AdminAddOnPromotion[] | null>(null)
const loadFailed = ref(false)
onMounted(async () => {
    const result = await getAdminAddOns()
    loadFailed.value = !result
    promotions.value = result
})

const TABS: { label: string, match: (promotion: AdminAddOnPromotion) => boolean }[] = [
    { label: '進行中', match: promotion => getAdminAddOnStatus(promotion).active },
    { label: '未生效／已結束', match: promotion => !getAdminAddOnStatus(promotion).active },
    { label: '全部', match: () => true },
]
const tabIndex = ref(0)
useQuerySync({ tab: tabQueryField(tabIndex, TABS.map(tab => tab.label)) })
const tabItems = computed(() => TABS.map(tab => ({ label: tab.label, count: promotions.value ? promotions.value.filter(tab.match).length : null })))
const visiblePromotions = computed(() => (promotions.value ?? []).filter(TABS[tabIndex.value]?.match ?? (() => true)))

function formatPeriod(promotion: AdminAddOnPromotion) {
    return formatPeriodText(promotion.startsAt, promotion.endsAt, formatDateYYYYMMDD)
}

const showEditor = ref(false)
const editing = ref<AdminAddOnPromotion | null>(null)
function openEditor(promotion: AdminAddOnPromotion | null) {
    editing.value = promotion
    showEditor.value = true
}
function onSaved(saved: AdminAddOnPromotion) {
    if (!promotions.value) return
    if (promotions.value.some(promotion => promotion.id === saved.id)) replaceItemById(promotions.value, saved)
    else promotions.value.unshift(saved)
}

const deleteTarget = ref<AdminAddOnPromotion | null>(null)
const deleting = ref(false)
async function remove() {
    if (!deleteTarget.value) return
    deleting.value = true
    const result = await deleteAddOn(deleteTarget.value.id)
    deleting.value = false
    deleteTarget.value = null
    if (!result) return
    promotions.value = result
    sendToast({ title: '已刪除加購活動', color: 'green', icon: 'i-heroicons-information-circle' })
}

usePageSeo(() => ({ title: '加購活動' }))
</script>
