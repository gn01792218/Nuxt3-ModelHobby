<template>
    <PanelCard tag="li" class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center gap-2">
            <ModelStatusBadge :status="purchaseInfo.status" :amount="purchaseInfo.amount" />
            <UBadge v-if="listing" :color="getListingStatusBadgeColor(listing.status)" variant="solid" size="xs">商品{{ ListingStatus[listing.status] }}</UBadge>
            <span class="ml-auto text-xs text-steel-300">#{{ purchaseInfo.id }}</span>
        </div>

        <dl class="grid grid-cols-2 gap-x-4 gap-y-3">
            <!-- 有追加金額時購買成本才是重點：放最上面並列出算式，方便核對 -->
            <InfoItem v-if="purchaseInfo.extraCosts?.length" label="購買成本（每件，單價＋追加金額）" class="col-span-2">
                <UnitCostBreakdown :source="purchaseInfo" class="text-base" />
                <span v-if="purchaseInfo.amount > 1" class="block text-xs text-steel-300">{{ purchaseInfo.amount }} 件共約 {{ formatRoundedTWD(unitCostTWD * purchaseInfo.amount) }}</span>
            </InfoItem>
            <InfoItem label="購買單價">
                <PurchasePriceText :price="purchaseInfo.price" :currency="purchaseInfo.currency" :exchange-rate="purchaseInfo.exchangeRate" />
            </InfoItem>
            <InfoItem label="購買日期" :value="formatDateYYYYMMDD(purchaseInfo.purchase_date ?? '')" />
            <InfoItem label="購買平台" :value="purchaseInfo.e_commerce_name" />
            <InfoItem label="購買商家" :value="purchaseInfo.shop_name" />
            <InfoItem v-if="purchaseInfo.extraCosts?.length" :label="`追加金額（每件，${purchaseInfo.extraCosts.length} 筆）`" class="col-span-2">
                <ul class="space-y-1">
                    <li v-for="cost in visibleExtraCosts" :key="cost.id" class="flex flex-wrap items-start gap-x-2">
                        <span>{{ cost.name }}</span>
                        <PurchasePriceText :price="Number(cost.price) || 0" :currency="cost.currency" :exchange-rate="cost.exchangeRate" />
                        <span v-if="cost.date" class="text-xs leading-5 text-steel-300">{{ formatDateYYYYMMDD(cost.date) }}</span>
                    </li>
                </ul>
                <button
                    v-if="(purchaseInfo.extraCosts?.length ?? 0) > EXTRA_COST_PREVIEW_COUNT"
                    type="button"
                    class="mt-1 text-xs font-bold text-acent-300 hover:text-acent-200"
                    :aria-expanded="showAllExtraCosts"
                    @click="showAllExtraCosts = !showAllExtraCosts"
                >{{ showAllExtraCosts ? '收起' : `顯示全部（還有 ${hiddenExtraCostCount} 筆）` }}</button>
            </InfoItem>
        </dl>

        <!-- 還沒賣出也沒填過賣出資料時不顯示，卡片只留有用的內容 -->
        <dl v-if="hasSellingInfo" class="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-steel-500/30 pt-3">
            <InfoItem label="賣出單價">
                <template v-if="purchaseInfo.sellingPrice">
                    <span class="font-bold">{{ formatCurrencyPrice(purchaseInfo.sellingPrice, purchaseInfo.sellingCurrency) }}</span>
                    <span v-if="profit !== null" class="block text-xs text-steel-300">毛利{{ purchaseInfo.sellingFees?.length ? '（已扣手續費）' : '' }} <span :class="profitClass(profit)">{{ profitText(profit) }}</span></span>
                </template>
                <template v-else>未填</template>
            </InfoItem>
            <InfoItem label="賣出日期" :value="formatDateYYYYMMDD(purchaseInfo.sellingDate ?? '')" />
            <InfoItem label="賣出通路" class="col-span-2" :value="getSellingChannelLabel(purchaseInfo.sellingChannel, purchaseInfo.sellingChannelNote) ?? '未記錄'" />
            <!-- 有手續費時列出每一項與實收算式，方便對帳 -->
            <InfoItem v-if="purchaseInfo.sellingFees?.length" :label="`手續費（整筆，${purchaseInfo.sellingFees.length} 筆）`" class="col-span-2">
                <ul class="space-y-1">
                    <li v-for="fee in purchaseInfo.sellingFees" :key="fee.id" class="flex flex-wrap gap-x-2">
                        <span>{{ fee.name }}</span>
                        <span>{{ formatCurrencyPrice(Number(fee.price) || 0, purchaseInfo.sellingCurrency) }}</span>
                    </li>
                </ul>
                <SellingFeeBreakdown v-if="purchaseInfo.sellingPrice" :source="purchaseInfo" :quantity="purchaseInfo.amount" class="mt-1 block text-xs text-steel-300" />
            </InfoItem>
            <InfoItem v-if="purchaseInfo.sellingNote" label="賣出備註" class="col-span-2">
                <ExpandableContent :collapsed-rem="6">
                    <p class="whitespace-pre-line">{{ purchaseInfo.sellingNote }}</p>
                </ExpandableContent>
            </InfoItem>
        </dl>

        <dl v-if="purchaseInfo.note" class="border-t border-steel-500/30 pt-3">
            <InfoItem label="備註">
                <ExpandableContent :collapsed-rem="6">
                    <p class="whitespace-pre-line">{{ purchaseInfo.note }}</p>
                </ExpandableContent>
            </InfoItem>
        </dl>

        <!-- owner 可直接在這裡改對應的完成資訊；沒對應時提醒（上架時沒有實拍照就不會顯示完成照） -->
        <div v-if="isOwner && finishInfos.length" class="space-y-1 border-t border-steel-500/30 pt-3">
            <ModelDetialPurchaseInfoFinishInfoLinkSelect
                :purchase-info-id="purchaseInfo.id"
                :linked-finish-info-id="purchaseInfo.finishInfoId ?? null"
                :finish-infos="finishInfos"
                @linked="(finishInfo) => emit('finishInfoLinked', finishInfo)"
            />
            <p v-if="!getLinkedFinishInfo(finishInfos, purchaseInfo.finishInfoId)" class="text-xs text-acent-300">尚未對應完成資訊，上架時沒有實拍照就不會顯示完成照</p>
        </div>

        <div class="mt-auto space-y-2 border-t border-steel-500/30 pt-3">
            <!-- 上架：限 owner；已有商品時改為編輯（不論商品狀態），沒有商品時只有可上架的狀態才顯示 -->
            <div v-if="isOwner && (listing || canListPurchaseInfo(purchaseInfo))" class="flex flex-wrap gap-2">
                <template v-if="listing">
                    <UButton size="sm" label="編輯商品" color="primary" icon="i-heroicons-building-storefront" @click="emit('editListing')" />
                    <UButton v-if="getSellableQuantity(listing) > 0" size="sm" label="賣出商品" color="white" icon="i-heroicons-banknotes" @click="emit('sell')" />
                </template>
                <UButton v-else size="sm" label="上架" color="primary" icon="i-heroicons-building-storefront" @click="emit('editListing')" />
            </div>
            <div class="flex flex-wrap gap-2">
                <UButton size="sm" label="修改" color="white" icon="i-heroicons-pencil-square" @click="emit('edit')" />
                <UButton size="sm" label="追加金額" color="white" icon="i-heroicons-plus" aria-label="新增追加金額" @click="emit('addExtraCost')" />
                <UButton v-if="purchaseInfo.amount > 1" size="sm" label="拆分" color="white" icon="i-heroicons-scissors" @click="emit('split')" />
                <UButton size="sm" label="刪除" color="red" icon="i-heroicons-trash" class="ml-auto" @click="emit('delete')" />
            </div>
        </div>
    </PanelCard>
</template>

<script setup lang="ts">
import type { ModelFinishInfo } from '~/types/finishInfo'
import { ModelStatus } from '~/types/model'
import type { PurchaseInfo } from '~/types/purchaseInfo'
import { ListingStatus, type Listing } from '~/types/shop'
import { getSellableQuantity, getSellingChannelLabel } from '~/utils/shopSale'
import { formatCurrencyPrice, formatRoundedTWD } from '~/utils/currency'

// 模型詳細頁的單筆購買紀錄卡片：只負責顯示與發出操作事件，資料異動由父層處理
const props = defineProps<{
    purchaseInfo: PurchaseInfo
    finishInfos: ModelFinishInfo[]
    listing?: Listing
}>()
const emit = defineEmits<{
    edit: []
    addExtraCost: []
    split: []
    delete: []
    editListing: []
    sell: []
    finishInfoLinked: [finishInfo: { id: number, gallery: string[] } | null]
}>()

const { isOwner } = useOwner()
const { getProfit, getUnitCostTWD, profitText, profitClass } = useProfit()
const { formatDateYYYYMMDD } = useDate()

const profit = computed(() => getProfit(props.purchaseInfo))
const unitCostTWD = computed(() => getUnitCostTWD(props.purchaseInfo))
//追加金額超過 EXTRA_COST_PREVIEW_COUNT 筆時先收起，卡片不會被拉得太長
const EXTRA_COST_PREVIEW_COUNT = 3
const showAllExtraCosts = ref(false)
const visibleExtraCosts = computed(() => {
    const costs = props.purchaseInfo.extraCosts ?? []
    return showAllExtraCosts.value ? costs : costs.slice(0, EXTRA_COST_PREVIEW_COUNT)
})
const hiddenExtraCostCount = computed(() => showAllExtraCosts.value ? 0 : Math.max(0, (props.purchaseInfo.extraCosts?.length ?? 0) - EXTRA_COST_PREVIEW_COUNT))
const hasSellingInfo = computed(() => {
    const { status, sellingPrice, sellingDate, sellingChannel, sellingFees, sellingNote } = props.purchaseInfo
    return status === ModelStatus.已賣出 || !!sellingPrice || !!sellingDate || !!sellingChannel || !!sellingFees?.length || !!sellingNote
})
</script>
